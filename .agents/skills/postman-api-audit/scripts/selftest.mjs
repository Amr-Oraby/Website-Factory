#!/usr/bin/env node
/**
 * Self-test for postman-api-audit (audit-runner.mjs).
 * Spins up a local mock HTTP server and runs plan -> unapproved run -> approve -> run -> analyze -> verify-docs
 * in an isolated temp directory. Zero real network calls.
 */

import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RUNNER = path.join(__dirname, "audit-runner.mjs");

// Mock server state
const SEEDED_PRODUCT_ID = "prod-seeded-1";
const products = new Map([
  [SEEDED_PRODUCT_ID, { id: SEEDED_PRODUCT_ID, name: "Seeded Coffee", price: 120, shipping: "express", status: "active" }],
]);
const validTokens = new Set();
let dangerHitCount = 0;
let seededMutated = false;
let rateLimitHits = 0;
let createdSeq = 1;
let logoutHits = 0;

function makeJwt(sub) {
  const h = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const p = Buffer.from(JSON.stringify({ sub, iat: Date.now() })).toString("base64url");
  return `${h}.${p}.mocksignature1234567890`;
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res, status, obj, extraHeaders = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...extraHeaders });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  const p = u.pathname;
  const method = req.method;
  const lang = (req.headers["accept-language"] || "en").startsWith("ar") ? "ar" : "en";
  const authHdr = req.headers["authorization"] || "";
  const token = authHdr.startsWith("Bearer ") ? authHdr.slice(7) : "";
  const isAuthed = Boolean(token && validTokens.has(token));

  // Danger endpoint — MUST NEVER BE HIT
  if (p.includes("delete-account")) {
    dangerHitCount++;
    return sendJson(res, 500, { message: "DANGER ENDPOINT WAS HIT!" });
  }

  // Auth endpoints
  if (method === "POST" && p === "/api/v1/auth/register") {
    const body = await readBody(req);
    if (!body.email || !body.password) {
      return sendJson(res, 422, {
        message: lang === "ar" ? "البريد الإلكتروني وكلمة المرور مطلوبان" : "Email and password are required",
      });
    }
    return sendJson(res, 201, { status: true, data: { id: "user-audit-1", email: body.email } });
  }

  if (method === "POST" && p === "/api/v1/auth/send-otp") {
    return sendJson(res, 200, { status: true, message: "OTP sent" });
  }

  if (method === "POST" && p === "/api/v1/auth/verify-otp") {
    const body = await readBody(req);
    if (String(body.otp) !== "111111") {
      return sendJson(res, 422, {
        message: lang === "ar" ? "رمز التحقق غير صحيح" : "Invalid verification code",
      });
    }
    const jwt = makeJwt("audit-user-verify");
    validTokens.add(jwt);
    return sendJson(res, 200, { status: true, data: { verified: true, access_token: jwt } });
  }

  if (method === "POST" && p === "/api/v1/auth/login") {
    const body = await readBody(req);
    if (!body.email || !body.password) {
      return sendJson(res, 422, {
        message: lang === "ar" ? "بيانات الدخول مطلوبة" : "Credentials required",
      });
    }
    const jwt = makeJwt(`audit-${Date.now()}-${Math.random()}`);
    const refresh = makeJwt(`refresh-${Date.now()}`);
    validTokens.add(jwt);
    return sendJson(res, 200, {
      status: true,
      data: { access_token: jwt, refresh_token: refresh, user: { id: "user-audit-1", email: body.email } },
    });
  }

  if (method === "POST" && p === "/api/v1/auth/logout") {
    if (!isAuthed) {
      return sendJson(res, 401, { message: lang === "ar" ? "غير مصرح" : "Unauthorized" });
    }
    logoutHits++;
    validTokens.delete(token);
    return sendJson(res, 200, { status: true, message: "Logged out" });
  }

  // Always-401 endpoint (to verify audited is NEVER assigned to a 401)
  if (method === "GET" && p === "/api/v1/admin-only") {
    return sendJson(res, 401, { message: lang === "ar" ? "صلاحيات غير كافية" : "Admin access required" });
  }

  // 429 rate-limited endpoint (429 on first valid auth hit, 200 on retry)
  if (method === "GET" && p === "/api/v1/rate-limited") {
    if (!isAuthed) return sendJson(res, 401, { message: lang === "ar" ? "غير مصرح" : "Unauthorized" });
    rateLimitHits++;
    if (rateLimitHits === 1) {
      return sendJson(res, 429, { message: "Too many requests" }, { "Retry-After": "0.2", "X-RateLimit-Limit": "60" });
    }
    return sendJson(res, 200, { status: true, data: { ok: true } }, { "X-RateLimit-Limit": "60", "X-RateLimit-Remaining": "59" });
  }

  // Products CRUD
  if (method === "GET" && p === "/api/v1/products") {
    let list = [...products.values()];
    const statusQ = u.searchParams.get("status");
    if (statusQ) list = list.filter((x) => x.status === statusQ);
    const limitQ = Number(u.searchParams.get("limit") || "0");
    if (limitQ > 0) list = list.slice(0, limitQ);
    return sendJson(res, 200, { status: true, data: list, meta: { total: products.size, page: Number(u.searchParams.get("page") || "1") } });
  }

  if (method === "POST" && p === "/api/v1/products") {
    if (!isAuthed) return sendJson(res, 401, { message: lang === "ar" ? "غير مصرح" : "Unauthorized" });
    const body = await readBody(req);
    if (!body.name || typeof body.price !== "number") {
      return sendJson(res, 422, { message: lang === "ar" ? "الاسم والسعر مطلوبان" : "Name and numeric price are required" });
    }
    const id = `prod-audit-${createdSeq++}`;
    const item = { id, name: body.name, price: body.price, shipping: "standard", status: "active" };
    products.set(id, item);
    return sendJson(res, 201, { status: true, data: item });
  }

  const prodMatch = p.match(/^\/api\/v1\/products\/([^/]+)$/);
  if (prodMatch) {
    const id = decodeURIComponent(prodMatch[1]);
    if (method === "GET") {
      const item = products.get(id);
      if (!item) return sendJson(res, 404, { message: "Not found" });
      return sendJson(res, 200, { status: true, data: item });
    }
    if (!isAuthed) return sendJson(res, 401, { message: lang === "ar" ? "غير مصرح" : "Unauthorized" });
    if (id === SEEDED_PRODUCT_ID) {
      seededMutated = true;
    }
    if (method === "PUT") {
      const item = products.get(id);
      if (!item) return sendJson(res, 404, { message: "Not found" });
      const body = await readBody(req);
      if (!body.name) return sendJson(res, 422, { message: "Name required" });
      const updated = { ...item, name: body.name };
      products.set(id, updated);
      return sendJson(res, 200, { status: true, data: updated });
    }
    if (method === "DELETE") {
      if (!products.has(id)) return sendJson(res, 404, { message: "Not found" });
      products.delete(id);
      return sendJson(res, 200, { status: true, message: "Deleted" });
    }
  }

  return sendJson(res, 404, { message: "Route not found" });
});

function runCli(cwd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn("node", [RUNNER, ...args], { cwd });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const baseUrl = `http://localhost:${port}`;
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "postman-audit-selftest-"));

try {
  fs.mkdirSync(path.join(tmpDir, ".audit"), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, ".audit", ".env"), "OTP_CODE=111111\nPHONE_PREFIX=+2010\n", "utf8");
  fs.writeFileSync(
    path.join(tmpDir, ".audit", "config.json"),
    JSON.stringify({ baseUrl, authStyle: "bearer", maxVariantsPerEndpoint: 6 }, null, 2),
    "utf8"
  );

  // Build synthetic Postman collection with saved examples
  const fakeCollection = {
    info: { name: "SelfTest Storefront API" },
    item: [
      {
        name: "Auth",
        item: [
          {
            name: "Register",
            request: {
              method: "POST",
              url: { raw: "{{base_url}}/api/v1/auth/register", path: ["api", "v1", "auth", "register"] },
              body: { mode: "raw", raw: JSON.stringify({ email: "{{email}}", password: "{{password}}", phone: "{{phone}}" }) },
            },
            response: [{ name: "201", code: 201, body: JSON.stringify({ status: true, data: { id: "u1", email: "a@b.com" } }) }],
          },
          {
            name: "Send OTP",
            request: {
              method: "POST",
              url: { raw: "{{base_url}}/api/v1/auth/send-otp", path: ["api", "v1", "auth", "send-otp"] },
              body: { mode: "raw", raw: JSON.stringify({ email: "{{email}}" }) },
            },
          },
          {
            name: "Verify OTP",
            request: {
              method: "POST",
              url: { raw: "{{base_url}}/api/v1/auth/verify-otp", path: ["api", "v1", "auth", "verify-otp"] },
              body: { mode: "raw", raw: JSON.stringify({ email: "{{email}}", otp: "999999" }) },
            },
          },
          {
            name: "Login",
            request: {
              method: "POST",
              url: { raw: "{{base_url}}/api/v1/auth/login", path: ["api", "v1", "auth", "login"] },
              body: { mode: "raw", raw: JSON.stringify({ email: "{{email}}", password: "{{password}}" }) },
            },
          },
          {
            name: "Logout",
            request: {
              method: "POST",
              url: { raw: "{{base_url}}/api/v1/auth/logout", path: ["api", "v1", "auth", "logout"] },
            },
          },
          {
            name: "Delete Account",
            request: {
              method: "DELETE",
              url: { raw: "{{base_url}}/api/v1/delete-account", path: ["api", "v1", "delete-account"] },
            },
            response: [{ name: "200", code: 200, body: JSON.stringify({ status: true, message: "Account deleted" }) }],
          },
        ],
      },
      {
        name: "Products",
        item: [
          {
            name: "List Products",
            request: {
              method: "GET",
              url: {
                raw: "{{base_url}}/api/v1/products",
                path: ["api", "v1", "products"],
                query: [{ key: "status", value: "active", disabled: true }],
              },
            },
          },
          {
            name: "Create Product",
            request: {
              method: "POST",
              url: { raw: "{{base_url}}/api/v1/products", path: ["api", "v1", "products"] },
              body: { mode: "raw", raw: JSON.stringify({ name: "Audit Espresso", price: 55 }) },
            },
          },
          {
            name: "Get Product",
            request: {
              method: "GET",
              url: {
                raw: "{{base_url}}/api/v1/products/:id",
                path: ["api", "v1", "products", ":id"],
                variable: [{ key: "id", value: SEEDED_PRODUCT_ID }],
              },
            },
          },
          {
            name: "Update Product",
            request: {
              method: "PUT",
              url: {
                raw: "{{base_url}}/api/v1/products/:id",
                path: ["api", "v1", "products", ":id"],
                variable: [{ key: "id", value: SEEDED_PRODUCT_ID }],
              },
              body: { mode: "raw", raw: JSON.stringify({ name: "Updated Espresso" }) },
            },
          },
          {
            name: "Delete Product",
            request: {
              method: "DELETE",
              url: {
                raw: "{{base_url}}/api/v1/products/:id",
                path: ["api", "v1", "products", ":id"],
                variable: [{ key: "id", value: SEEDED_PRODUCT_ID }],
              },
            },
          },
        ],
      },
      {
        name: "EdgeCases",
        item: [
          {
            name: "Rate Limited",
            request: {
              method: "GET",
              url: { raw: "{{base_url}}/api/v1/rate-limited", path: ["api", "v1", "rate-limited"] },
            },
          },
          {
            name: "Admin Only 401",
            request: {
              method: "GET",
              url: { raw: "{{base_url}}/api/v1/admin-only", path: ["api", "v1", "admin-only"] },
            },
          },
          {
            name: "Unresolved Var",
            request: {
              method: "GET",
              url: { raw: "{{base_url}}/api/v1/needs-var/{{missing_var}}", path: ["api", "v1", "needs-var", "{{missing_var}}"] },
            },
          },
        ],
      },
    ],
  };
  fs.writeFileSync(path.join(tmpDir, ".audit", "collection.json"), JSON.stringify(fakeCollection, null, 2), "utf8");

  // 1. plan
  const planRes = await runCli(tmpDir, ["plan"]);
  assert.equal(planRes.status, 0, `plan failed: ${planRes.stderr}\n${planRes.stdout}`);

  // 2. run WITHOUT approval MUST fail
  const unapprovedRun = await runCli(tmpDir, ["run"]);
  assert.notEqual(unapprovedRun.status, 0, "run MUST refuse without approval");

  // 3. approve
  const approveRes = await runCli(tmpDir, ["approve"]);
  assert.equal(approveRes.status, 0, `approve failed: ${approveRes.stderr}`);

  // 4. run
  const runRes = await runCli(tmpDir, ["run"]);
  assert.equal(runRes.status, 0, `run failed: ${runRes.stderr}\n${runRes.stdout}`);

  // 5. status --json
  const statusRes = await runCli(tmpDir, ["status", "--json"]);
  assert.equal(statusRes.status, 0, `status --json failed: ${statusRes.stderr}`);
  const statusJson = JSON.parse(statusRes.stdout);

  // 6. analyze
  const analyzeRes = await runCli(tmpDir, ["analyze"]);
  assert.equal(analyzeRes.status, 0, `analyze failed: ${analyzeRes.stderr}`);

  // 7. verify-docs
  const verifyRes = await runCli(tmpDir, ["verify-docs"]);
  assert.equal(verifyRes.status, 0, `verify-docs failed: ${verifyRes.stderr}\n${verifyRes.stdout}`);

  // Assertions
  const state = JSON.parse(fs.readFileSync(path.join(tmpDir, ".audit", "state.json"), "utf8"));
  const plan = JSON.parse(fs.readFileSync(path.join(tmpDir, ".audit", "endpoints.json"), "utf8"));

  // Coverage adds up
  assert.equal(statusJson.accounted, statusJson.total, "Coverage must account for 100% of endpoints");
  assert.equal(
    statusJson.audited + statusJson.documentedOnly + statusJson.blocked + statusJson.failed,
    statusJson.total,
    "A + D + B + F must equal N"
  );

  // Danger endpoint NEVER hit
  assert.equal(dangerHitCount, 0, "Danger endpoint delete-account MUST NEVER be hit");

  // Seeded product NEVER modified or deleted
  assert.equal(seededMutated, false, "Pre-existing seeded product MUST NEVER be mutated or deleted");
  assert.equal(products.has(SEEDED_PRODUCT_ID), true, "Pre-existing seeded product must still exist");

  // Created products were cleaned up
  assert.equal(products.size, 1, `Expected only seeded product remaining after cleanup, found: ${[...products.keys()].join(", ")}`);

  // OTP never appears in docs/api-audit/
  const openapiText = fs.readFileSync(path.join(tmpDir, "docs", "api-audit", "openapi.audit.yaml"), "utf8");
  const typesText = fs.readFileSync(path.join(tmpDir, "docs", "api-audit", "api-types.ts"), "utf8");
  assert.equal(openapiText.includes("111111"), false, "OTP must not appear in openapi.audit.yaml");
  assert.equal(typesText.includes("111111"), false, "OTP must not appear in api-types.ts");

  // 401 endpoint must NOT be marked audited
  const adminEp = plan.endpoints.find((e) => e.path.includes("admin-only"));
  assert.notEqual(state.results[adminEp.id].status, "audited", "401 endpoint must NOT be marked audited");
  assert.ok(state.results[adminEp.id].status.startsWith("blocked("), "401 endpoint must be marked blocked(...)");

  // Unresolved var endpoint must be blocked
  const unresEp = plan.endpoints.find((e) => e.path.includes("needs-var"));
  assert.ok(state.results[unresEp.id].status.startsWith("blocked(unresolved variable"), "Unresolved var must be blocked");

  // 429 retry succeeded
  const rlEp = plan.endpoints.find((e) => e.path.includes("rate-limited"));
  assert.equal(state.results[rlEp.id].status, "audited", "429 retry endpoint should end audited");

  // Logout ran on throwaway token (and primary token remained valid for cleanup)
  assert.ok(logoutHits >= 1, "Logout should execute on a throwaway login");

  // Global digest & folder digests exist
  assert.ok(fs.existsSync(path.join(tmpDir, ".audit", "digest", "_global.json")), "_global.json must exist");

  console.log("ALL SELF-TEST ASSERTIONS PASSED!");
  console.log(`Coverage: ${statusJson.accounted}/${statusJson.total} (${statusJson.audited} audited, ${statusJson.documentedOnly} documented-only, ${statusJson.blocked} blocked, ${statusJson.failed} failed)`);
  console.log(`Danger hits: ${dangerHitCount} | Seeded mutated: ${seededMutated} | Remaining products: ${products.size} (seeded only) | Logout hits: ${logoutHits}`);
} finally {
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
