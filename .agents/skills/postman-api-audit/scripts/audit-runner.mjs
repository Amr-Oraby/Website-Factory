#!/usr/bin/env node
/**
 * postman-api-audit runner (Node 18+, ESM, zero dependencies).
 * Commands:
 *   check-collection | fetch-collection | plan | approve | confirm-production |
 *   run [--only X] [--limit N] [--fresh] | resume | cleanup |
 *   analyze | verify-docs | status [--json]
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const AUDIT_DIR = path.join(ROOT, ".audit");
const RAW_DIR = path.join(AUDIT_DIR, "raw");
const DIGEST_DIR = path.join(AUDIT_DIR, "digest");
const OUT_DIR = path.join(ROOT, "docs", "api-audit");
const COLLECTION_FILE = path.join(AUDIT_DIR, "collection.json");
const ENV_JSON_FILE = path.join(AUDIT_DIR, "environment.json");
const DOTENV_FILE = path.join(AUDIT_DIR, ".env");
const CONFIG_FILE = path.join(AUDIT_DIR, "config.json");
const ENDPOINTS_FILE = path.join(AUDIT_DIR, "endpoints.json");
const DANGER_FILE = path.join(AUDIT_DIR, "danger.json");
const APPROVAL_FILE = path.join(AUDIT_DIR, "plan-approval.json");
const STATE_FILE = path.join(AUDIT_DIR, "state.json");

const THROTTLE_MS = 250;
const TIMEOUT_MS = 20_000;
const DEFAULT_MAX_CORE_VARIANTS = 8;
const MAX_WRONG_OTP_ATTEMPTS = 3;
const FAKE_UUID = "00000000-0000-0000-0000-000000000000";
const FAKE_INT_ID = "99999999999";

const UNDOCUMENTED_PROBES = [
  ["page", "1"],
  ["limit", "2"],
  ["per_page", "2"],
  ["offset", "0"],
  ["cursor", ""],
  ["sort", "created_at"],
  ["order", "desc"],
  ["search", "a"],
  ["q", "a"],
  ["status", "active"],
  ["from", "2025-01-01"],
  ["to", "2026-12-31"],
];

// Core non-removable Danger Zone denylist (Rule 8b + A3)
const CORE_DANGER_RE =
  /(delete[-_ ]?account|account\/delete|delete[-_ ]?user|delete[-_ ]?profile|deactivate|close[-_ ]?account|terminate|wipe|purge|truncate|change[-_ ]?password|change[-_ ]?email|change[-_ ]?phone|حذف[\s_-]?الحساب|إلغاء[\s_-]?الحساب)/i;
const CORE_PAYMENT_RE =
  /(\/pay(ment|ments)?\b|\/charge(s)?\b|\/refund(s)?\b|\/payout(s)?\b|\/transfer(s)?\b|\/withdraw(al)?\b|\/wire\b|money[-_ ]?transfer|wallet\/transfer)/i;

// Extended Danger Zone patterns (removable only via user's removedDangerIds in plan)
const EXTENDED_DANGER_RE =
  /(reset[-_ ]?all|drop[-_ ]?table|drop[-_ ]?database|\bdrop\b|delete[-_ ]?all|bulk[-_ ]?delete|revoke[-_ ]?all|logout[-_ ]?all|checkout|place[-_ ]?order|top[-_ ]?up|topup|deposit|\bsubscribe\b|\bunsubscribe\b)/i;
const DANGER_SELF_DELETE_RE = /\/(me|profile|account|user|users\/[^/]+)\/?$/i;
const PERMANENT_DELETE_TEXT_RE =
  /(permanent(ly)?\s+delet|irreversible|cannot\s+be\s+undone|hard[- ]?delete|حذف\s+نهائي)/i;

const OTP_SEND_RE =
  /(send[-_ ]?otp|resend[-_ ]?otp|request[-_ ]?otp|send[-_ ]?code|send[-_ ]?verification|otp\/send)/i;
const OTP_VERIFY_RE =
  /(verify[-_ ]?otp|check[-_ ]?otp|confirm[-_ ]?otp|verify[-_ ]?(code|phone|email|account)|otp\/verify)/i;
const LOGOUT_RE = /(logout|log[-_ ]?out|sign[-_ ]?out|signout|revoke[-_ ]?token|invalidate)/i;
const SIDE_EFFECT_RE =
  /(send[-_ ]?(sms|email|mail|notification|push)|notify|webhook|broadcast|invite|email\/send|sms\/send)/i;

// Whole-word secret key detection (A6) — does NOT match shipping, mapping, pinned, zip_code
const SECRET_KEY_RE =
  /(^(pin|otp|code)$|(^|_)(pin_code|otp_code|verification_code)$|(token|password|passwd|secret|api[-_]?key|authorization|private[-_]?key))/i;
const OTP_FIELD_KEY_RE = /^(otp|code|verification_code|otp_code|pin_code)$/i;
const PHONE_KEY_RE = /(phone|mobile|tel)/i;
const PHONE_VALUE_RE = /^(\+|0)\d[\d\s-]{7,13}\d$/;
const EMAIL_RE = /\b([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)(@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;

// ---------------------------------------------------------------------------
// File, Env & Hostname Utilities
// ---------------------------------------------------------------------------

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file, fallback = null) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, data) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function loadDotEnv(file) {
  const env = {};
  if (!fs.existsSync(file)) return env;
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function slugify(str) {
  return (
    String(str || "root")
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
      .replace(/^-+|-+$/g, "") || "root"
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// A5: Strict hostname-label production detection
const NON_PROD_LABELS = new Set([
  "dev",
  "develop",
  "development",
  "staging",
  "stage",
  "test",
  "testing",
  "qa",
  "sandbox",
  "uat",
  "preprod",
  "demo",
  "local",
  "localhost",
]);

function isNonProductionUrl(urlStr) {
  if (!urlStr) return false;
  try {
    const u = new URL(urlStr);
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (["127.0.0.1", "::1", "0.0.0.0", "localhost"].includes(host)) return true;
    if (host.endsWith(".local") || host.endsWith(".test") || host.endsWith(".localhost")) return true;
    const labels = host.split(/[.-]/).filter(Boolean);
    // Match exact DNS dot-separated labels only (not substrings like latest.com or contest.example.com)
    const dotLabels = host.split(".").filter(Boolean);
    if (dotLabels.some((lbl) => NON_PROD_LABELS.has(lbl))) return true;
    // Also allow hyphenated prefix/suffix labels like api-staging.example.com -> ["api","staging"]
    // Only on subdomains (not the registrable domain's main label unless it's a single label)
    if (dotLabels.length >= 3) {
      const subParts = dotLabels.slice(0, -2).flatMap((l) => l.split("-"));
      if (subParts.some((p) => NON_PROD_LABELS.has(p))) return true;
    }
    return false;
  } catch {
    return false;
  }
}

// A1: Derive resourceKey from path (first non-api, non-version segment)
function deriveResourceKey(pathStr) {
  const clean = String(pathStr || "")
    .replace(/^https?:\/\/[^/]+/i, "")
    .split("?")[0];
  const segments = clean
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => !/^(\{\{.*\}\}|:.*)$/.test(s));
  for (const seg of segments) {
    if (/^(api|v\d+|rest|public|private|mobile|web)$/i.test(seg)) continue;
    return slugify(seg);
  }
  return slugify(segments[0] || "resource");
}

function pathDepth(pathStr) {
  return String(pathStr || "")
    .replace(/^https?:\/\/[^/]+/i, "")
    .split("?")[0]
    .split("/")
    .filter(Boolean).length;
}

// ---------------------------------------------------------------------------
// Redaction & Masking (Rule 6 & A6)
// ---------------------------------------------------------------------------

function maskEmail(str) {
  return str.replace(EMAIL_RE, (_, a, _b, domain) => `${a}***${domain}`);
}

function maskPhone(str) {
  const trimmed = str.trim();
  if (!PHONE_VALUE_RE.test(trimmed)) return str;
  const digits = trimmed.replace(/[^\d+]/g, "");
  const prefix = digits.slice(0, Math.min(4, digits.length - 4));
  const suffix = digits.slice(-4);
  return `${prefix}******${suffix}`;
}

function maskString(str, otpCode, secrets = [], keyName = "") {
  if (typeof str !== "string") return str;
  let out = str;
  if (otpCode && otpCode.length >= 4) {
    out = out.split(otpCode).join("<OTP>");
  }
  for (const s of secrets) {
    if (s && s.length >= 6) out = out.split(s).join("<REDACTED>");
  }
  out = maskEmail(out);
  if (PHONE_KEY_RE.test(keyName) || PHONE_VALUE_RE.test(out.trim())) {
    out = maskPhone(out);
  }
  return out;
}

function sanitizeValue(val, opts = {}, keyName = "") {
  const { otpCode = "", secrets = [], maxArrayItems = Infinity } = opts;
  if (val === null || val === undefined) return val;
  if (typeof val === "string") return maskString(val, otpCode, secrets, keyName);
  if (typeof val !== "object") return val;
  if (Array.isArray(val)) {
    const slice = Number.isFinite(maxArrayItems) ? val.slice(0, maxArrayItems) : val;
    return slice.map((item) => sanitizeValue(item, opts, keyName));
  }
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (SECRET_KEY_RE.test(k)) {
      out[k] = OTP_FIELD_KEY_RE.test(k) || /^(pin|otp|code)$/i.test(k) ? "<OTP>" : "<REDACTED>";
    } else {
      out[k] = sanitizeValue(v, opts, k);
    }
  }
  return out;
}

function collectSecrets(dotEnv, state) {
  const secrets = [];
  for (const [k, v] of Object.entries(dotEnv || {})) {
    if (v && k !== "OTP_CODE" && (SECRET_KEY_RE.test(k) || k === "POSTMAN_API_KEY")) {
      secrets.push(v);
    }
  }
  if (state?.identity?.password) secrets.push(state.identity.password);
  for (const tok of Object.values(state?.tokens || {})) {
    if (tok?.accessToken) secrets.push(tok.accessToken);
    if (tok?.refreshToken) secrets.push(tok.refreshToken);
  }
  return [...new Set(secrets)].filter((s) => s && s.length >= 6);
}

// ---------------------------------------------------------------------------
// Variable Resolution (B1: case- & separator-insensitive + dynamic vars)
// ---------------------------------------------------------------------------

function normalizeVarKey(k) {
  return String(k || "")
    .toLowerCase()
    .replace(/[-_.]/g, "");
}

function lookupNormalized(map, name) {
  if (!map) return undefined;
  if (map[name] !== undefined && map[name] !== "") return map[name];
  const target = normalizeVarKey(name);
  for (const [k, v] of Object.entries(map)) {
    if (v !== undefined && v !== "" && normalizeVarKey(k) === target) return v;
  }
  return undefined;
}

function resolveDynamicVar(name) {
  switch (name) {
    case "$guid":
    case "$randomUUID":
      return crypto.randomUUID();
    case "$timestamp":
      return String(Math.floor(Date.now() / 1000));
    case "$isoTimestamp":
      return new Date().toISOString();
    case "$randomInt":
      return String(Math.floor(Math.random() * 1000));
    case "$randomEmail":
      return `audit.${Date.now()}.${Math.floor(Math.random() * 999)}@example.test`;
    case "$randomFullName":
      return "Audit Test User";
    case "$randomPhoneNumber":
      return `+2010${String(Math.floor(10000000 + Math.random() * 89999999))}`;
    case "$randomAlphaNumeric":
      return crypto.randomBytes(4).toString("hex");
    default:
      return null;
  }
}

function resolveTemplate(input, scopes) {
  if (typeof input !== "string") return input;
  return input.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, rawName) => {
    const name = rawName.trim();
    if (name.startsWith("$")) {
      const dyn = resolveDynamicVar(name);
      return dyn !== null ? dyn : match;
    }
    const norm = normalizeVarKey(name);
    if (["otp", "code", "verificationcode", "otpcode", "pincode"].includes(norm)) {
      if (scopes.otpOverride !== undefined) return scopes.otpOverride;
      if (scopes.isNonProd && scopes.env?.OTP_CODE) return scopes.env.OTP_CODE;
    }
    for (const map of [
      scopes.overrideVars,
      scopes.captured,
      scopes.env,
      scopes.envJson,
      scopes.folderVars,
      scopes.collectionVars,
    ]) {
      const val = lookupNormalized(map, name);
      if (val !== undefined) return String(val);
    }
    return match;
  });
}

function findUnresolvedVars(str) {
  if (typeof str !== "string") return [];
  const out = new Set();
  for (const m of str.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)) {
    const n = m[1].trim();
    if (!n.startsWith("$")) out.add(n);
  }
  return [...out];
}

// ---------------------------------------------------------------------------
// Collection Parsing & Danger Classification (A2, A3, Rule 8b, Rule 10)
// ---------------------------------------------------------------------------

function parseScriptCaptures(events = []) {
  const captures = [];
  const complexScripts = [];
  const setRe =
    /pm\.(environment|collectionVariables|variables)\.set\(\s*['"]([^'"]+)['"]\s*,\s*([^)]+)\)/g;

  for (const ev of events || []) {
    const lines = Array.isArray(ev?.script?.exec) ? ev.script.exec : [];
    const code = lines.join("\n").trim();
    if (!code) continue;
    let matchedAny = false;
    for (const m of code.matchAll(setRe)) {
      matchedAny = true;
      captures.push({ scope: m[1], variable: m[2], expression: m[3].trim() });
    }
    if (!matchedAny && /(pm\.sendRequest|CryptoJS|eval\(|atob\(|btoa\(|for\s*\(|while\s*\()/i.test(code)) {
      complexScripts.push(ev.listen || "script");
    }
  }
  return { captures, complexScripts };
}

function classifyCoreDanger(ep, auditCreatedIds = new Set()) {
  const method = (ep.method || "GET").toUpperCase();
  const text = `${ep.name || ""} ${ep.path || ""} ${ep.rawUrl || ""}`;
  const descAndBody = `${ep.description || ""} ${typeof ep.body?.raw === "string" ? ep.body.raw : ""}`;

  if (CORE_DANGER_RE.test(text)) {
    return { danger: true, core: true, reason: "Core denylist: account deletion, credential change, or wipe/purge" };
  }
  if (method !== "GET" && (CORE_PAYMENT_RE.test(ep.path || "") || /(payment|refund|money[- ]?transfer)/i.test(ep.name || ""))) {
    return { danger: true, core: true, reason: "Core denylist: payment, refund, or money-transfer mutation" };
  }
  if (method === "DELETE" && DANGER_SELF_DELETE_RE.test(ep.path || "")) {
    const idMatch = (ep.path || "").match(/\/users\/([^/]+)\/?$/i);
    if (!idMatch || !auditCreatedIds.has(idMatch[1])) {
      return { danger: true, core: true, reason: "Core denylist: DELETE targeting user/account/profile not created by audit" };
    }
  }
  if (PERMANENT_DELETE_TEXT_RE.test(descAndBody)) {
    return { danger: true, core: true, reason: "Core denylist: description/body mentions permanent deletion" };
  }
  return { danger: false, core: false, reason: null };
}

function classifyDanger(ep, auditCreatedIds = new Set()) {
  const core = classifyCoreDanger(ep, auditCreatedIds);
  if (core.danger) return core;
  const text = `${ep.name || ""} ${ep.path || ""} ${ep.rawUrl || ""}`;
  if (EXTENDED_DANGER_RE.test(text)) {
    return { danger: true, core: false, reason: "Extended denylist: checkout, subscription, bulk/drop, or top-up operation" };
  }
  return { danger: false, core: false, reason: null };
}

function assertNotDanger(ep, resolvedUrl, method, dangerIds, auditCreatedIds = new Set()) {
  if (dangerIds.has(ep.id)) {
    const err = new Error(`BLOCKED_BY_DANGER_GUARD: ${method} ${resolvedUrl} (${ep.id})`);
    err.code = "BLOCKED_BY_DANGER_GUARD";
    throw err;
  }
  const core = classifyCoreDanger({ ...ep, method, path: resolvedUrl, rawUrl: resolvedUrl }, auditCreatedIds);
  if (core.danger) {
    const err = new Error(`BLOCKED_BY_DANGER_GUARD: ${method} ${resolvedUrl} — ${core.reason}`);
    err.code = "BLOCKED_BY_DANGER_GUARD";
    throw err;
  }
}

function parseUrl(urlObj) {
  if (!urlObj) return { raw: "", path: "/", query: [], pathVars: [] };
  if (typeof urlObj === "string") {
    const [base, qs] = urlObj.split("?");
    const query = [];
    if (qs) {
      for (const pair of qs.split("&")) {
        const [k, v = ""] = pair.split("=");
        if (k) query.push({ key: decodeURIComponent(k), value: decodeURIComponent(v), disabled: false });
      }
    }
    const cleanPath = base.replace(/^https?:\/\/[^/]+/i, "").replace(/^\{\{[^}]+\}\}/, "") || "/";
    return { raw: urlObj, path: cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`, query, pathVars: [] };
  }
  const pathParts = Array.isArray(urlObj.path)
    ? "/" + urlObj.path.filter((p) => p !== "").join("/")
    : (urlObj.raw || "").replace(/^https?:\/\/[^/]+/i, "").replace(/^\{\{[^}]+\}\}/, "").split("?")[0] || "/";
  const raw =
    urlObj.raw ||
    [
      urlObj.protocol ? `${urlObj.protocol}://` : "",
      Array.isArray(urlObj.host) ? urlObj.host.join(".") : urlObj.host || "",
      pathParts,
    ].join("");
  const query = (urlObj.query || []).map((q) => ({
    key: q.key,
    value: q.value ?? "",
    disabled: Boolean(q.disabled),
    description: typeof q.description === "string" ? q.description : q.description?.content || "",
  }));
  const pathVars = (urlObj.variable || []).map((v) => ({
    key: v.key,
    value: v.value ?? "",
    description: typeof v.description === "string" ? v.description : v.description?.content || "",
  }));
  // Also extract :param tokens from path segments if missing from variable[]
  const knownPv = new Set(pathVars.map((v) => v.key));
  for (const m of pathParts.matchAll(/\/:([A-Za-z0-9_]+)/g)) {
    if (!knownPv.has(m[1])) {
      knownPv.add(m[1]);
      pathVars.push({ key: m[1], value: "", description: "" });
    }
  }
  return { raw, path: pathParts.startsWith("/") ? pathParts : `/${pathParts}`, query, pathVars };
}

function normalizeBody(body) {
  if (!body || !body.mode) return null;
  if (body.mode === "raw") {
    return { mode: "raw", raw: body.raw || "", language: body.options?.raw?.language || "json" };
  }
  if (body.mode === "urlencoded") {
    return {
      mode: "urlencoded",
      fields: (body.urlencoded || [])
        .filter((f) => !f.disabled)
        .map((f) => ({ key: f.key, value: f.value ?? "", type: "text" })),
    };
  }
  if (body.mode === "formdata") {
    return {
      mode: "formdata",
      fields: (body.formdata || [])
        .filter((f) => !f.disabled)
        .map((f) => ({ key: f.key, value: f.value ?? "", type: f.type || "text", src: f.src || "" })),
    };
  }
  if (body.mode === "graphql") {
    return {
      mode: "graphql",
      query: body.graphql?.query || "",
      variables: body.graphql?.variables || "",
    };
  }
  return { mode: body.mode };
}

function walkCollection(items, ctx, acc) {
  for (const item of items || []) {
    if (Array.isArray(item.item)) {
      const folderName = ctx.folder ? `${ctx.folder}/${item.name}` : item.name;
      const folderAuth = item.auth || ctx.auth;
      const folderVars = { ...ctx.folderVars };
      for (const v of item.variable || []) {
        if (v.key && !v.disabled) folderVars[v.key] = v.value ?? "";
      }
      walkCollection(item.item, { folder: folderName, auth: folderAuth, folderVars }, acc);
    } else if (item.request) {
      const req = item.request;
      const method = (req.method || "GET").toUpperCase();
      const parsedUrl = parseUrl(req.url);
      const auth = req.auth || ctx.auth || null;
      const headers = (req.header || [])
        .filter((h) => !h.disabled)
        .map((h) => ({ key: h.key, value: h.value ?? "" }));
      const body = normalizeBody(req.body);
      const { captures, complexScripts } = parseScriptCaptures(item.event);
      const savedExamples = (item.response || []).map((ex) => ({
        name: ex.name || "",
        status: ex.code ?? null,
        statusText: ex.status || "",
        body: ex.body || "",
      }));

      const varsUsed = new Set([
        ...findUnresolvedVars(parsedUrl.raw),
        ...headers.flatMap((h) => findUnresolvedVars(h.value)),
        ...(body?.raw ? findUnresolvedVars(body.raw) : []),
        ...(body?.fields ? body.fields.flatMap((f) => findUnresolvedVars(f.value)) : []),
      ]);

      const folder = ctx.folder || "general";
      const id = `${slugify(folder)}__${method.toLowerCase()}_${slugify(item.name || parsedUrl.path)}_${acc.length + 1}`;
      const hasPathId =
        parsedUrl.pathVars.length > 0 ||
        /\/\{\{[^}]*id[^}]*\}\}(\/|$)/i.test(parsedUrl.path) ||
        /\/:[A-Za-z0-9_]+(\/|$)/.test(parsedUrl.path);

      const ep = {
        id,
        name: item.name || `${method} ${parsedUrl.path}`,
        folder,
        folderSlug: slugify(folder.split("/")[0]),
        resourceKey: deriveResourceKey(parsedUrl.path),
        method,
        rawUrl: parsedUrl.raw,
        path: parsedUrl.path,
        pathVars: parsedUrl.pathVars,
        hasPathId,
        query: parsedUrl.query,
        headers,
        auth,
        body,
        description: typeof req.description === "string" ? req.description : req.description?.content || "",
        savedExamples,
        varsUsed: [...varsUsed],
        varsCaptured: captures,
        complexScripts,
        folderVars: ctx.folderVars,
      };

      const dangerInfo = classifyDanger(ep);
      ep.isDanger = dangerInfo.danger;
      ep.isCoreDanger = dangerInfo.core;
      ep.dangerReason = dangerInfo.reason;
      ep.isLogout = !ep.isDanger && LOGOUT_RE.test(`${ep.name} ${ep.path}`);
      ep.isOtpSend = !ep.isDanger && OTP_SEND_RE.test(`${ep.name} ${ep.path}`);
      ep.isOtpVerify = !ep.isDanger && OTP_VERIFY_RE.test(`${ep.name} ${ep.path}`);
      ep.isSignup = !ep.isDanger && method === "POST" && /(register|signup|sign[-_ ]?up)/i.test(`${ep.name} ${ep.path}`);
      ep.isLogin = !ep.isDanger && method === "POST" && /(login|sign[-_ ]?in|authenticate|auth\/token)/i.test(`${ep.name} ${ep.path}`);
      ep.isRefresh = !ep.isDanger && method === "POST" && /(refresh[-_ ]?token|auth\/refresh)/i.test(`${ep.name} ${ep.path}`);
      ep.isSideEffect =
        !ep.isDanger &&
        !ep.isOtpSend &&
        !ep.isOtpVerify &&
        !ep.isLogout &&
        method !== "GET" &&
        SIDE_EFFECT_RE.test(`${ep.name} ${ep.path}`);

      acc.push(ep);
    }
  }
}

// B4 + A2: Execution priority: signup/OTP/login -> POST creates -> GET lists -> GET details -> PUT/PATCH -> DELETE -> logout -> danger
function executionPriority(ep) {
  if (ep.isDanger) return 99;
  if (ep.isLogout) return 80;
  if (ep.isSignup) return 10;
  if (ep.isOtpSend) return 11;
  if (ep.isOtpVerify) return 12;
  if (ep.isLogin) return 13;
  if (ep.isRefresh) return 14;
  if (ep.method === "POST") return 20;
  if (ep.method === "GET" && !ep.hasPathId) return 30;
  if (ep.method === "GET" && ep.hasPathId) return 35;
  if (ep.method === "PUT" || ep.method === "PATCH") return 40;
  if (ep.method === "DELETE") return 50;
  return 60;
}

// ---------------------------------------------------------------------------
// Command: check-collection & fetch-collection
// ---------------------------------------------------------------------------

function cmdCheckCollection() {
  if (!fs.existsSync(COLLECTION_FILE)) {
    console.log("valid_json=no folders=0 endpoints=0 saved_examples=0 variables=0 (missing .audit/collection.json)");
    process.exit(1);
  }
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(COLLECTION_FILE, "utf8"));
  } catch {
    console.log("valid_json=no folders=0 endpoints=0 saved_examples=0 variables=0");
    process.exit(1);
  }
  const col = raw?.collection || raw;
  if (!col || !Array.isArray(col.item)) {
    console.log("valid_json=no folders=0 endpoints=0 saved_examples=0 variables=0");
    process.exit(1);
  }

  let folders = 0;
  let endpoints = 0;
  let savedExamples = 0;
  const countItems = (items) => {
    for (const item of items || []) {
      if (Array.isArray(item.item)) {
        folders++;
        countItems(item.item);
      } else if (item.request) {
        endpoints++;
        if (Array.isArray(item.response)) savedExamples += item.response.length;
      }
    }
  };
  countItems(col.item);
  const variables = Array.isArray(col.variable) ? col.variable.length : 0;
  console.log(
    `valid_json=yes folders=${folders} endpoints=${endpoints} saved_examples=${savedExamples} variables=${variables}`
  );
  if (endpoints === 0) process.exit(1);
}

async function cmdFetchCollection() {
  const dotEnv = loadDotEnv(DOTENV_FILE);
  const config = readJson(CONFIG_FILE, {});
  const apiKey = dotEnv.POSTMAN_API_KEY;
  const collectionId = config.collectionId || dotEnv.COLLECTION_ID;
  const environmentId = config.environmentId || dotEnv.ENVIRONMENT_ID;

  if (!apiKey) {
    console.error("Missing POSTMAN_API_KEY in .audit/.env. Add it or fall back to Postman MCP.");
    process.exit(1);
  }
  if (!collectionId) {
    console.error("Missing collectionId in .audit/config.json.");
    process.exit(1);
  }

  ensureDir(AUDIT_DIR);
  try {
    const colRes = await fetch(`https://api.getpostman.com/collections/${encodeURIComponent(collectionId)}`, {
      headers: { "X-Api-Key": apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!colRes.ok) {
      console.error(`Postman API error fetching collection: HTTP ${colRes.status}`);
      process.exit(1);
    }
    const colData = await colRes.json();
    writeJson(COLLECTION_FILE, colData);
    console.log("Saved .audit/collection.json (0 MCP calls).");

    if (environmentId) {
      const envRes = await fetch(`https://api.getpostman.com/environments/${encodeURIComponent(environmentId)}`, {
        headers: { "X-Api-Key": apiKey, Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!envRes.ok) {
        console.error(`Postman API error fetching environment: HTTP ${envRes.status}`);
        process.exit(1);
      }
      const envData = await envRes.json();
      writeJson(ENV_JSON_FILE, envData);
      console.log("Saved .audit/environment.json (0 MCP calls).");
    }
  } catch (err) {
    console.error(`Could not reach api.getpostman.com (${err?.message || err}). Fall back to Postman MCP.`);
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// Command: plan, approve, confirm-production (A3, A4)
// ---------------------------------------------------------------------------

function cmdPlan() {
  const rawCol = readJson(COLLECTION_FILE);
  if (!rawCol) {
    console.error("Missing .audit/collection.json. Run `fetch-collection` or Phase 1 discovery first.");
    process.exit(1);
  }
  const collection = rawCol.collection || rawCol;
  const config = readJson(CONFIG_FILE, {});
  const dotEnv = loadDotEnv(DOTENV_FILE);
  const envJson = readJson(ENV_JSON_FILE, null);

  const collectionVars = {};
  for (const v of collection.variable || []) {
    if (v.key && !v.disabled) collectionVars[v.key] = v.value ?? "";
  }
  const envVars = {};
  for (const v of envJson?.environment?.values || envJson?.values || []) {
    if (v.key && v.enabled !== false) envVars[v.key] = v.value ?? "";
  }

  const baseUrl =
    config.baseUrl ||
    dotEnv.BASE_URL ||
    envVars.base_url ||
    envVars.baseUrl ||
    collectionVars.base_url ||
    collectionVars.baseUrl ||
    "";

  const endpoints = [];
  walkCollection(collection.item || [], { folder: "", auth: collection.auth || null, folderVars: {} }, endpoints);

  const extraDanger = new Set(config.extraDangerIds || []);
  const removedDanger = new Set(config.removedDangerIds || []);
  for (const ep of endpoints) {
    if (extraDanger.has(ep.id)) {
      ep.isDanger = true;
      ep.dangerReason = "Added to danger list by user";
    } else if (removedDanger.has(ep.id) && !ep.isCoreDanger) {
      // A3: removedDangerIds cannot remove core denylist items
      ep.isDanger = false;
      ep.dangerReason = null;
    }
  }

  endpoints.sort((a, b) => executionPriority(a) - executionPriority(b));

  const dangerList = endpoints
    .filter((e) => e.isDanger)
    .map((e) => ({
      id: e.id,
      method: e.method,
      path: e.path,
      name: e.name,
      core: e.isCoreDanger,
      reason: e.dangerReason,
    }));

  const isNonProd = isNonProductionUrl(baseUrl);
  writeJson(ENDPOINTS_FILE, {
    generatedAt: new Date().toISOString(),
    baseUrl,
    isNonProduction: isNonProd,
    collectionVars,
    endpoints,
  });
  // Write danger.json AFTER endpoints.json so its mtime is >= endpoints.json (A3)
  writeJson(DANGER_FILE, { generatedAt: new Date().toISOString(), danger: dangerList });
  // A4: Enforceable approval gate reset on every new plan
  writeJson(APPROVAL_FILE, {
    approved: false,
    planGeneratedAt: new Date().toISOString(),
    baseUrl,
    totalEndpoints: endpoints.length,
    dangerCount: dangerList.length,
  });

  const byMethod = {};
  for (const ep of endpoints) byMethod[ep.method] = (byMethod[ep.method] || 0) + 1;
  const executable = endpoints.filter((e) => !e.isDanger);
  const destructiveCount = executable.filter((e) => ["PUT", "PATCH", "DELETE"].includes(e.method)).length;
  const otpEndpoints = endpoints.filter((e) => e.isOtpSend || e.isOtpVerify);
  const sideEffects = executable.filter((e) => e.isSideEffect);
  const maxCore = config.maxVariantsPerEndpoint || DEFAULT_MAX_CORE_VARIANTS;
  const estRequests = executable.reduce((sum, e) => sum + (e.method === "GET" ? maxCore + 8 : maxCore + 2), 0);

  console.log("=== AUDIT PLAN SUMMARY ===");
  console.log(`Base URL: ${baseUrl || "(unset)"} [${isNonProd ? "NON-PROD" : "PRODUCTION-LIKE — REQUIRES confirm-production"}]`);
  console.log(`Total endpoints: ${endpoints.length} (Executable: ${executable.length}, Danger/Documented-Only: ${dangerList.length})`);
  console.log(`By method: ${Object.entries(byMethod).map(([m, c]) => `${m}=${c}`).join(", ")}`);
  console.log(`Destructive (PUT/PATCH/DELETE on audit-created resources only): ${destructiveCount}`);
  console.log(`Estimated HTTP requests: ~${estRequests}`);

  console.log("\n--- (a) Will NOT be executed (Danger Zone) ---");
  if (dangerList.length === 0) console.log("  (none detected)");
  else {
    for (const d of dangerList) {
      console.log(`  - [${d.method}] ${d.path} (${d.name})${d.core ? " [CORE]" : ""} — ${d.reason}`);
    }
  }

  console.log("\n--- (b) Detected OTP Flow ---");
  if (otpEndpoints.length === 0) console.log("  (no OTP endpoints detected)");
  else {
    for (const o of otpEndpoints) {
      console.log(`  - [${o.isOtpSend ? "SEND" : "VERIFY"}] ${o.method} ${o.path} (${o.name})`);
    }
    console.log(
      `  Convention: ${isNonProd ? "Fixed OTP from .audit/.env (OTP_CODE) + wrong-code test (000000, max 3) BEFORE valid verify" : "DISABLED on production-like URL"}`
    );
  }

  console.log("\n--- (c) Audit Test Account ---");
  const signupEp = endpoints.find((e) => e.isSignup);
  console.log(
    signupEp
      ? `  Will register ONE dedicated audit identity via ${signupEp.method} ${signupEp.path} so all PUT/PATCH/DELETE target only its own resources.`
      : "  No signup endpoint detected; will use configured credentials in .audit/.env and mutate only resources created during this run."
  );

  console.log("\n--- (d) Side-Effect Endpoints (ONE batch approval) ---");
  if (sideEffects.length === 0) console.log("  (none detected outside fixed-OTP)");
  else {
    for (const s of sideEffects) console.log(`  - [${s.method}] ${s.path} (${s.name})`);
  }

  console.log("\nNext step (USER runs in terminal): node .agents/skills/postman-api-audit/scripts/audit-runner.mjs approve");
  if (!isNonProd) {
    console.log("Production URL detected (USER runs in terminal): node .agents/skills/postman-api-audit/scripts/audit-runner.mjs confirm-production");
  }
}

function cmdApprove() {
  const approval = readJson(APPROVAL_FILE);
  if (!approval) {
    console.error("No .audit/plan-approval.json found. Run `plan` first.");
    process.exit(1);
  }
  approval.approved = true;
  approval.approvedAt = new Date().toISOString();
  writeJson(APPROVAL_FILE, approval);
  console.log("Plan approved. You may now run the audit.");
}

function cmdConfirmProduction() {
  const config = readJson(CONFIG_FILE, {});
  config.productionConfirmed = true;
  config.productionConfirmedAt = new Date().toISOString();
  writeJson(CONFIG_FILE, config);
  console.log("Production execution confirmed in .audit/config.json.");
}

// ---------------------------------------------------------------------------
// HTTP Execution, Auth & Body Helpers (A1, B1, B3, B8)
// ---------------------------------------------------------------------------

function buildPathAndUrl(ep, baseUrl, scopes, opts = {}) {
  const { extraQuery = {}, fakeIdValue = null, resourceId = null } = opts;
  let pathPart = ep.path || "/";

  // Replace :param segments ONLY in pathPart (never touching host:port like localhost:3000)
  for (const pv of ep.pathVars || []) {
    const val = fakeIdValue !== null ? fakeIdValue : resourceId !== null ? resourceId : null;
    if (val !== null) {
      pathPart = pathPart.replace(new RegExp(`/:${pv.key}(?=/|$)`, "g"), `/${encodeURIComponent(val)}`);
    } else {
      // Leave unresolved marker so B2 catches it instead of falling back to "1" or hard-coded ID
      pathPart = pathPart.replace(new RegExp(`/:${pv.key}(?=/|$)`, "g"), `{{${pv.key}}}`);
    }
  }

  // Replace {{...id...}} in pathPart with fakeIdValue or resourceId if provided
  if (fakeIdValue !== null || resourceId !== null) {
    const chosen = fakeIdValue !== null ? fakeIdValue : resourceId;
    pathPart = pathPart.replace(/\{\{\s*[^}]*id[^}]*\s*\}\}/gi, encodeURIComponent(chosen));
  }

  pathPart = resolveTemplate(pathPart, scopes);
  const cleanBase = String(baseUrl || "").replace(/\/+$/, "");
  const fullPath = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
  const fullStr = `${cleanBase}${fullPath}`;

  // Check for unresolved vars before URL construction
  const unresolved = findUnresolvedVars(fullStr);
  if (unresolved.length > 0) {
    return { url: fullStr, unresolved };
  }

  const u = new URL(fullStr);
  // Apply enabled collection query params (resolved)
  for (const q of ep.query || []) {
    if (q.disabled) continue;
    const val = resolveTemplate(String(q.value ?? ""), scopes);
    if (findUnresolvedVars(val).length === 0) {
      u.searchParams.set(q.key, val);
    }
  }
  for (const [k, v] of Object.entries(extraQuery)) {
    if (v === null) u.searchParams.delete(k);
    else u.searchParams.set(k, String(v));
  }
  return { url: u.toString(), unresolved: [] };
}

function applyAuthHeaders(headers, urlObj, auth, tokenObj, dotEnv, config, mode = "valid") {
  if (mode === "none") return; // B1: no Authorization header AND no Cookie
  if (mode === "invalid") {
    headers["Authorization"] = "Bearer invalid_expired_audit_token_000000";
    return;
  }
  if (tokenObj?.cookies && Object.keys(tokenObj.cookies).length > 0) {
    headers["Cookie"] = Object.entries(tokenObj.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
  const effectiveToken = tokenObj?.accessToken || dotEnv.ACCESS_TOKEN || "";
  const style = auth?.type || config.authStyle || "bearer";
  if (style === "cookie") return;
  if (style === "bearer" && effectiveToken) {
    headers["Authorization"] = `Bearer ${effectiveToken}`;
  } else if (style === "apikey") {
    const keyName =
      auth?.apikey?.find((x) => x.key === "key")?.value || config.apiKeyHeader || "X-API-Key";
    const loc = auth?.apikey?.find((x) => x.key === "in")?.value || "header";
    const keyVal = effectiveToken || dotEnv.API_KEY || "";
    if (keyVal) {
      if (loc === "query") urlObj.searchParams.set(keyName, keyVal);
      else headers[keyName] = keyVal;
    }
  } else if (style === "basic") {
    const user = dotEnv.BASIC_USER || dotEnv.EMAIL || "";
    const pass = dotEnv.BASIC_PASSWORD || dotEnv.PASSWORD || "";
    if (user) headers["Authorization"] = `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;
  } else if (effectiveToken) {
    headers[config.authHeader || "Authorization"] =
      config.authPrefix === "" ? effectiveToken : `${config.authPrefix || "Bearer"} ${effectiveToken}`;
  }
}

function replaceHardcodedOtpFields(obj, otpValue) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (OTP_FIELD_KEY_RE.test(k) && typeof v !== "object") {
      out[k] = otpValue;
    } else if (v && typeof v === "object") {
      out[k] = replaceHardcodedOtpFields(v, otpValue);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function buildBody(ep, scopes, opts = {}) {
  const { overrideBody = undefined, formMode = "valid", applyOtpOverride = false } = opts;
  if (["GET", "HEAD"].includes(ep.method)) return { body: undefined, contentType: null, unresolved: [] };

  const otpToUse = scopes.otpOverride !== undefined ? scopes.otpOverride : scopes.isNonProd ? scopes.env?.OTP_CODE || "111111" : null;

  if (overrideBody !== undefined) {
    if (overrideBody === null) return { body: undefined, contentType: null, unresolved: [] };
    return { body: JSON.stringify(overrideBody), contentType: "application/json", unresolved: [] };
  }
  if (!ep.body) return { body: undefined, contentType: null, unresolved: [] };

  if (ep.body.mode === "raw") {
    let resolved = resolveTemplate(ep.body.raw || "", scopes);
    const unresolved = findUnresolvedVars(resolved);
    if (unresolved.length > 0) return { body: resolved, contentType: "application/json", unresolved };
    if (applyOtpOverride && otpToUse !== null) {
      const parsed = tryParseJson(resolved);
      if (parsed && typeof parsed === "object") {
        resolved = JSON.stringify(replaceHardcodedOtpFields(parsed, otpToUse));
      }
    }
    return { body: resolved, contentType: ep.body.language === "json" ? "application/json" : "text/plain", unresolved: [] };
  }

  if (ep.body.mode === "urlencoded") {
    const params = new URLSearchParams();
    const unresolved = [];
    for (const f of ep.body.fields || []) {
      let val = resolveTemplate(f.value, scopes);
      unresolved.push(...findUnresolvedVars(val));
      if (applyOtpOverride && otpToUse !== null && OTP_FIELD_KEY_RE.test(f.key)) val = otpToUse;
      params.append(f.key, val);
    }
    return { body: params.toString(), contentType: "application/x-www-form-urlencoded", unresolved: [...new Set(unresolved)] };
  }

  if (ep.body.mode === "formdata") {
    const fd = new FormData();
    const unresolved = [];
    for (const f of ep.body.fields || []) {
      if (f.type === "file") {
        if (formMode === "missing_file") continue;
        if (formMode === "wrong_file_type") {
          fd.append(f.key, new Blob(["not-an-image"], { type: "application/x-msdownload" }), "audit.exe");
        } else {
          const png = Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
            "base64"
          );
          fd.append(f.key, new Blob([png], { type: "image/png" }), "audit-sample.png");
        }
      } else {
        let val = resolveTemplate(f.value, scopes);
        unresolved.push(...findUnresolvedVars(val));
        if (applyOtpOverride && otpToUse !== null && OTP_FIELD_KEY_RE.test(f.key)) val = otpToUse;
        fd.append(f.key, val);
      }
    }
    return { body: fd, contentType: null, unresolved: [...new Set(unresolved)] };
  }

  if (ep.body.mode === "graphql") {
    const q = resolveTemplate(ep.body.query || "", scopes);
    const vRaw = ep.body.variables ? resolveTemplate(ep.body.variables, scopes) : "{}";
    const unresolved = [...new Set([...findUnresolvedVars(q), ...findUnresolvedVars(vRaw)])];
    const variables = formMode === "empty_graphql_vars" ? {} : tryParseJson(vRaw) || {};
    return { body: JSON.stringify({ query: q, variables }), contentType: "application/json", unresolved };
  }

  return { body: undefined, contentType: null, unresolved: [] };
}

function tryParseJson(text) {
  if (!text || typeof text !== "string") return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function extractFieldRecursive(obj, keys) {
  if (!obj || typeof obj !== "object") return null;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
  }
  for (const nested of ["data", "result", "payload", "auth", "user", "item"]) {
    if (obj[nested] && typeof obj[nested] === "object" && !Array.isArray(obj[nested])) {
      const found = extractFieldRecursive(obj[nested], keys);
      if (found !== null) return found;
    }
  }
  return null;
}

function extractListFirstItem(obj) {
  if (!obj) return null;
  if (Array.isArray(obj)) return obj[0] && typeof obj[0] === "object" ? obj[0] : null;
  if (typeof obj === "object") {
    for (const k of ["data", "items", "results", "records", "rows"]) {
      if (Array.isArray(obj[k]) && obj[k][0] && typeof obj[k][0] === "object") return obj[k][0];
      if (obj[k] && typeof obj[k] === "object" && Array.isArray(obj[k].data) && obj[k].data[0]) return obj[k].data[0];
    }
  }
  return null;
}

function parseSetCookies(res) {
  const cookies = {};
  const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  for (const line of list) {
    const pair = line.split(";")[0];
    const eq = pair.indexOf("=");
    if (eq > 0) cookies[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  return cookies;
}

async function sendHttp({ ep, method, url, headers, body, dangerIds, auditCreatedIds, otpCode, secrets }) {
  assertNotDanger(ep, url, method, dangerIds, auditCreatedIds);

  let attempt = 0;
  let retries429 = 0;
  while (attempt < 3) {
    attempt++;
    await sleep(THROTTLE_MS);
    const start = Date.now();
    try {
      const res = await fetch(url, {
        method,
        headers,
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const elapsedMs = Date.now() - start;
      if (res.status === 429 && attempt < 3) {
        retries429++;
        const retryAfter = Number(res.headers.get("retry-after") || "1");
        await sleep(Math.min(Math.max(retryAfter, 0.2), 15) * 1000);
        continue;
      }
      const text = await res.text();
      const json = tryParseJson(text);
      const pickedHeaders = {};
      for (const h of [
        "content-type",
        "x-ratelimit-limit",
        "x-ratelimit-remaining",
        "x-ratelimit-reset",
        "retry-after",
        "cache-control",
        "x-total-count",
        "x-page",
        "x-per-page",
        "link",
      ]) {
        const v = res.headers.get(h);
        if (v !== null) pickedHeaders[h] = v;
      }
      return {
        ok: res.ok,
        status: res.status,
        elapsedMs,
        retries429,
        cookies: parseSetCookies(res),
        contentType: res.headers.get("content-type") || "",
        headers: pickedHeaders,
        body:
          json !== null
            ? sanitizeValue(json, { otpCode, secrets })
            : maskString(text.slice(0, 4000), otpCode, secrets),
        rawJson: json,
      };
    } catch (err) {
      if (err?.code === "BLOCKED_BY_DANGER_GUARD") throw err;
      if (attempt >= 3) {
        return {
          ok: false,
          status: 0,
          elapsedMs: Date.now() - start,
          retries429,
          cookies: {},
          error: err?.message || String(err),
          headers: {},
          body: null,
          rawJson: null,
        };
      }
      await sleep(500 * attempt);
    }
  }
}

// ---------------------------------------------------------------------------
// Auth Bootstrap (B1) & Cleanup (B5)
// ---------------------------------------------------------------------------

function createAuditIdentity(dotEnv) {
  const ts = Date.now();
  const prefix = dotEnv.PHONE_PREFIX || "+2010";
  const rand8 = String(Math.floor(10000000 + Math.random() * 89999999));
  const password = `Audit!${crypto.randomBytes(5).toString("hex")}9A`;
  return {
    email: dotEnv.EMAIL || `audit.${ts}@example.test`,
    phone: dotEnv.PHONE || `${prefix}${rand8}`,
    password: dotEnv.PASSWORD || password,
    name: "Audit Test User",
    first_name: "Audit",
    last_name: "User",
    username: `audit_${ts}`,
  };
}

function seedIdentityIntoCaptured(identity, captured) {
  Object.assign(captured, {
    email: identity.email,
    phone: identity.phone,
    mobile: identity.phone,
    password: identity.password,
    password_confirmation: identity.password,
    name: identity.name,
    first_name: identity.first_name,
    last_name: identity.last_name,
    username: identity.username,
    full_name: identity.name,
  });
}

function applyCapturedFromResponse(ep, rawJson, state, auditCreatedIds, isCreateSuccess = false) {
  if (!rawJson || typeof rawJson !== "object") return;
  // B1.7: Honor varsCaptured parsed from scripts
  for (const cap of ep.varsCaptured || []) {
    const val = extractFieldRecursive(rawJson, [cap.variable, cap.variable.replace(/^.*_/, "")]);
    if (val !== null && typeof val !== "object") {
      state.captured[cap.variable] = String(val);
    }
  }
  const tok = extractFieldRecursive(rawJson, ["access_token", "accessToken", "token", "jwt"]);
  const ref = extractFieldRecursive(rawJson, ["refresh_token", "refreshToken"]);
  if (tok && typeof tok === "string" && tok.length > 8 && (ep.isLogin || ep.isOtpVerify || ep.isSignup || ep.isRefresh)) {
    state.tokens.primary = {
      ...(state.tokens.primary || {}),
      accessToken: tok,
      refreshToken: typeof ref === "string" ? ref : state.tokens.primary?.refreshToken || null,
    };
    state.captured.access_token = tok;
    state.captured.token = tok;
    if (typeof ref === "string") state.captured.refresh_token = ref;
  }
  // A1: Track EVERY 2xx resource creation per resourceKey
  if (isCreateSuccess && ep.method === "POST" && !ep.isLogin && !ep.isOtpSend && !ep.isOtpVerify && !ep.isSignup && !ep.isRefresh && !ep.isLogout) {
    const id = extractFieldRecursive(rawJson, ["id", "_id", "uuid"]);
    if (id !== null && typeof id !== "object") {
      const idStr = String(id);
      auditCreatedIds.add(idStr);
      if (!state.created[ep.resourceKey]) state.created[ep.resourceKey] = [];
      if (!state.created[ep.resourceKey].some((x) => x.id === idStr)) {
        state.created[ep.resourceKey].push({
          id: idStr,
          endpointId: ep.id,
          path: ep.path,
          depth: pathDepth(ep.path),
        });
      }
      state.captured[`${ep.resourceKey}_id`] = idStr;
    }
  }
  // B4: Capture first item ID from GET list for READ-ONLY detail GETs
  if (ep.method === "GET" && !ep.hasPathId) {
    const first = extractListFirstItem(rawJson);
    if (first) {
      const id = extractFieldRecursive(first, ["id", "_id", "uuid"]);
      if (id !== null && typeof id !== "object") {
        state.captured[`${ep.resourceKey}_read_id`] = String(id);
        if (!state.captured.id) state.captured.id = String(id);
      }
      for (const [k, v] of Object.entries(first)) {
        if (/_id$/i.test(k) && (typeof v === "string" || typeof v === "number")) {
          state.captured[k] = String(v);
        }
      }
    }
  }
}

async function runBootstrap({ plan, state, baseUrl, isNonProd, dotEnv, envVars, config, dangerIds, auditCreatedIds, otpCode }) {
  if (state.bootstrap?.done) return state.bootstrap;
  if (!state.identity) state.identity = createAuditIdentity(dotEnv);
  seedIdentityIntoCaptured(state.identity, state.captured);

  const authFlow = {
    done: true,
    ok: true,
    reason: null,
    wrongOtpObserved: [],
    otpAccepted: null,
    secondaryRoleLoggedIn: false,
  };

  const signupEp = plan.endpoints.find((e) => e.isSignup && !e.isDanger);
  const sendOtpEp = plan.endpoints.find((e) => e.isOtpSend && !e.isDanger);
  const verifyOtpEp = plan.endpoints.find((e) => e.isOtpVerify && !e.isDanger);
  const loginEp = plan.endpoints.find((e) => e.isLogin && !e.isDanger);

  const callBootstrapStep = async (ep, label, scopeOverrides = {}, applyOtpOverride = false) => {
    const scopes = {
      isNonProd,
      captured: state.captured,
      env: dotEnv,
      envJson: envVars,
      folderVars: ep.folderVars || {},
      collectionVars: plan.collectionVars || {},
      ...scopeOverrides,
    };
    const { url, unresolved } = buildPathAndUrl(ep, baseUrl, scopes);
    if (unresolved.length > 0) return { ok: false, status: 0, unresolved };
    const headers = { Accept: "application/json", "Accept-Language": "en" };
    for (const h of ep.headers || []) {
      if (h.key.toLowerCase() === "authorization") continue;
      headers[h.key] = resolveTemplate(h.value, scopes);
    }
    const { body, contentType, unresolved: bodyUnres } = buildBody(ep, scopes, { applyOtpOverride });
    if (bodyUnres.length > 0) return { ok: false, status: 0, unresolved: bodyUnres };
    if (contentType) headers["Content-Type"] = contentType;
    return await sendHttp({
      ep,
      method: ep.method,
      url,
      headers,
      body,
      dangerIds,
      auditCreatedIds,
      otpCode,
      secrets: collectSecrets(dotEnv, state),
    });
  };

  if (signupEp) {
    const r = await callBootstrapStep(signupEp, "bootstrap_signup");
    if (r?.ok && r.rawJson) {
      applyCapturedFromResponse(signupEp, r.rawJson, state, auditCreatedIds);
      if (Object.keys(r.cookies || {}).length) {
        state.tokens.primary = { ...(state.tokens.primary || {}), cookies: r.cookies };
      }
    }
  }

  if (sendOtpEp && isNonProd) {
    await callBootstrapStep(sendOtpEp, "bootstrap_send_otp");
  }

  if (verifyOtpEp && isNonProd) {
    // B1.4: Wrong-OTP test BEFORE valid verify (max 3 attempts)
    for (let w = 1; w <= Math.min(MAX_WRONG_OTP_ATTEMPTS, 2); w++) {
      const wr = await callBootstrapStep(verifyOtpEp, `bootstrap_wrong_otp_${w}`, { otpOverride: "000000" }, true);
      authFlow.wrongOtpObserved.push({ attempt: w, status: wr?.status || 0, body: wr?.body || null });
    }
    const vr = await callBootstrapStep(verifyOtpEp, "bootstrap_verify_otp", { otpOverride: otpCode }, true);
    if (vr?.ok) {
      authFlow.otpAccepted = true;
      applyCapturedFromResponse(verifyOtpEp, vr.rawJson, state, auditCreatedIds);
    } else {
      authFlow.otpAccepted = false;
      authFlow.ok = false;
      authFlow.reason = "OTP convention not accepted on this environment: provide a valid code";
      state.bootstrap = authFlow;
      writeJson(STATE_FILE, state);
      return authFlow;
    }
  }

  if (loginEp) {
    const lr = await callBootstrapStep(loginEp, "bootstrap_login");
    if (lr?.ok) {
      applyCapturedFromResponse(loginEp, lr.rawJson, state, auditCreatedIds);
      if (Object.keys(lr.cookies || {}).length) {
        state.tokens.primary = { ...(state.tokens.primary || {}), cookies: lr.cookies };
      }
    } else if (!state.tokens.primary?.accessToken && !dotEnv.ACCESS_TOKEN) {
      authFlow.ok = false;
      authFlow.reason = `login returned HTTP ${lr?.status || 0}`;
    }

    // Secondary role login if configured in .env
    if (dotEnv.SECONDARY_ROLE_TOKEN) {
      state.tokens.secondary = { accessToken: dotEnv.SECONDARY_ROLE_TOKEN };
      authFlow.secondaryRoleLoggedIn = true;
    } else if (dotEnv.SECONDARY_ROLE_EMAIL && dotEnv.SECONDARY_ROLE_PASSWORD) {
      const sr = await callBootstrapStep(loginEp, "bootstrap_secondary_login", {
        overrideVars: {
          email: dotEnv.SECONDARY_ROLE_EMAIL,
          password: dotEnv.SECONDARY_ROLE_PASSWORD,
        },
      });
      const secTok = extractFieldRecursive(sr?.rawJson, ["access_token", "accessToken", "token", "jwt"]);
      if (sr?.ok && secTok) {
        state.tokens.secondary = { accessToken: String(secTok), cookies: sr.cookies || {} };
        authFlow.secondaryRoleLoggedIn = true;
      }
    }
  }

  state.bootstrap = authFlow;
  writeJson(STATE_FILE, state);
  return authFlow;
}

async function runCleanup(plan, state, dotEnv, envVars, config, dangerIds, auditCreatedIds, otpCode) {
  const baseUrl = plan.baseUrl || config.baseUrl || dotEnv.BASE_URL || "";
  const isNonProd = isNonProductionUrl(baseUrl);
  const allItems = [];
  for (const [resourceKey, list] of Object.entries(state.created || {})) {
    for (const item of list || []) {
      allItems.push({ ...item, resourceKey });
    }
  }
  // B5: Delete children (deeper paths) before parents
  allItems.sort((a, b) => (b.depth || 0) - (a.depth || 0));

  const cleanup = { attempted: 0, succeeded: 0, failed: 0, skipped: 0, items: [] };
  for (const item of allItems) {
    const delEp = plan.endpoints.find(
      (e) => e.method === "DELETE" && !e.isDanger && !dangerIds.has(e.id) && e.resourceKey === item.resourceKey
    );
    if (!delEp) {
      cleanup.skipped++;
      cleanup.items.push({ resourceKey: item.resourceKey, id: item.id, status: "skipped(no DELETE endpoint)" });
      continue;
    }
    cleanup.attempted++;
    try {
      const scopes = {
        isNonProd,
        captured: state.captured,
        env: dotEnv,
        envJson: envVars,
        folderVars: delEp.folderVars || {},
        collectionVars: plan.collectionVars || {},
      };
      const { url, unresolved } = buildPathAndUrl(delEp, baseUrl, scopes, { resourceId: item.id });
      if (unresolved.length > 0) {
        cleanup.failed++;
        cleanup.items.push({ resourceKey: item.resourceKey, id: item.id, status: `failed(unresolved: ${unresolved.join(",")})` });
        continue;
      }
      const u = new URL(url);
      const headers = { Accept: "application/json" };
      applyAuthHeaders(headers, u, delEp.auth, state.tokens?.primary, dotEnv, config, "valid");
      const r = await sendHttp({
        ep: delEp,
        method: "DELETE",
        url: u.toString(),
        headers,
        body: undefined,
        dangerIds,
        auditCreatedIds,
        otpCode,
        secrets: collectSecrets(dotEnv, state),
      });
      if (r?.ok || r?.status === 404) {
        cleanup.succeeded++;
        cleanup.items.push({ resourceKey: item.resourceKey, id: item.id, status: `deleted(${r.status})` });
      } else {
        cleanup.failed++;
        cleanup.items.push({ resourceKey: item.resourceKey, id: item.id, status: `failed(${r?.status || 0})` });
      }
    } catch (err) {
      cleanup.failed++;
      cleanup.items.push({ resourceKey: item.resourceKey, id: item.id, status: `failed(${err?.message || err})` });
    }
  }
  state.cleanup = cleanup;
  writeJson(STATE_FILE, state);
  return cleanup;
}

// ---------------------------------------------------------------------------
// Command: run / resume / cleanup
// ---------------------------------------------------------------------------

function parseFlags(args) {
  const flags = { only: null, limit: null, fresh: false, json: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--only" && args[i + 1]) flags.only = args[++i].toLowerCase();
    else if (args[i] === "--limit" && args[i + 1]) flags.limit = Number(args[++i]);
    else if (args[i] === "--fresh") flags.fresh = true;
    else if (args[i] === "--json") flags.json = true;
  }
  return flags;
}

function initState(plan) {
  return {
    startedAt: new Date().toISOString(),
    total: plan.endpoints.length,
    identity: null,
    bootstrap: null,
    tokens: {},
    captured: {},
    created: {},
    results: {},
    cleanup: null,
  };
}

async function cmdRun(isResume, flags) {
  const plan = readJson(ENDPOINTS_FILE);
  const dangerDoc = readJson(DANGER_FILE);
  const approval = readJson(APPROVAL_FILE);

  if (!plan) {
    console.error("Missing .audit/endpoints.json. Run `plan` first.");
    process.exit(1);
  }
  // A3: Verify danger.json exists and is newer than (or equal to) endpoints.json
  if (!dangerDoc || fs.statSync(DANGER_FILE).mtimeMs < fs.statSync(ENDPOINTS_FILE).mtimeMs) {
    console.error("SAFETY GUARD: .audit/danger.json is missing or older than .audit/endpoints.json. Re-run `plan`.");
    process.exit(1);
  }
  // A4: Enforceable approval gate
  if (!approval?.approved) {
    console.error("APPROVAL REQUIRED: Plan has not been approved. User must run `node audit-runner.mjs approve` first.");
    process.exit(1);
  }

  const config = readJson(CONFIG_FILE, {});
  const dotEnv = loadDotEnv(DOTENV_FILE);
  const envJson = readJson(ENV_JSON_FILE, null);
  const envVars = {};
  for (const v of envJson?.environment?.values || envJson?.values || []) {
    if (v.key && v.enabled !== false) envVars[v.key] = v.value ?? "";
  }

  const baseUrl = plan.baseUrl || config.baseUrl || dotEnv.BASE_URL || "";
  const isNonProd = isNonProductionUrl(baseUrl);
  if (!isNonProd && config.productionConfirmed !== true) {
    console.error("PRODUCTION GUARD: Base URL is production-like. User must run `node audit-runner.mjs confirm-production` first.");
    process.exit(1);
  }

  const dangerIds = new Set((dangerDoc.danger || []).map((d) => d.id));
  const otpCode = isNonProd ? dotEnv.OTP_CODE || "111111" : "";

  // B6: Plain `run` refuses to erase existing state.json with results
  const existingState = readJson(STATE_FILE, null);
  if (!isResume && existingState && Object.keys(existingState.results || {}).length > 0) {
    if (!flags.fresh) {
      console.error("Existing .audit/state.json has results. Use `resume` to continue or `run --fresh` to clean up and restart.");
      process.exit(1);
    }
    const oldCreatedIds = new Set(Object.values(existingState.created || {}).flat().map((x) => x.id));
    await runCleanup(plan, existingState, dotEnv, envVars, config, dangerIds, oldCreatedIds, otpCode);
  }

  const state = isResume && existingState ? existingState : initState(plan);
  const auditCreatedIds = new Set(Object.values(state.created || {}).flat().map((x) => x.id));
  const maxCore = config.maxVariantsPerEndpoint || DEFAULT_MAX_CORE_VARIANTS;

  try {
    // B1: Auth bootstrap runs first
    const boot = await runBootstrap({
      plan,
      state,
      baseUrl,
      isNonProd,
      dotEnv,
      envVars,
      config,
      dangerIds,
      auditCreatedIds,
      otpCode,
    });
    if (!boot.ok) {
      console.error(`Auth bootstrap failed: ${boot.reason}`);
      for (const ep of plan.endpoints) {
        if (state.results[ep.id]) continue;
        if (ep.isDanger || dangerIds.has(ep.id)) {
          state.results[ep.id] = { status: "documented-only(danger)", reason: ep.dangerReason, variantsRun: 0 };
        } else {
          state.results[ep.id] = { status: `blocked(auth bootstrap failed: ${boot.reason})`, variantsRun: 0 };
        }
      }
      writeJson(STATE_FILE, state);
      printCoverage(plan, state, !flags.only && !flags.limit);
      return;
    }

    const targets = plan.endpoints.filter((ep) => {
      if (flags.only) {
        if (flags.only === "auth") {
          return ep.isSignup || ep.isOtpSend || ep.isOtpVerify || ep.isLogin || ep.isRefresh || ep.folderSlug === "auth";
        }
        return ep.folderSlug === flags.only || ep.folder.toLowerCase().includes(flags.only);
      }
      return true;
    });

    const total = plan.endpoints.length;
    let executedThisBatch = 0;

    for (let idx = 0; idx < targets.length; idx++) {
      const ep = targets[idx];
      const globalNum = plan.endpoints.findIndex((x) => x.id === ep.id) + 1;
      if (isResume && state.results[ep.id]) continue;
      if (flags.limit && executedThisBatch >= flags.limit) break;
      executedThisBatch++;

      if (ep.isDanger || dangerIds.has(ep.id)) {
        state.results[ep.id] = { status: "documented-only(danger)", reason: ep.dangerReason, variantsRun: 0 };
        writeJson(STATE_FILE, state);
        console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> documented-only(danger)`);
        continue;
      }

      if (ep.isSideEffect && config.allowSideEffects !== true) {
        state.results[ep.id] = {
          status: "blocked(side-effect endpoint skipped by user choice; set allowSideEffects: true in .audit/config.json)",
          variantsRun: 0,
        };
        writeJson(STATE_FILE, state);
        console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> blocked(side-effect)`);
        continue;
      }

      if ((ep.isOtpSend || ep.isOtpVerify) && !isNonProd) {
        state.results[ep.id] = {
          status: "blocked(production guard: OTP endpoints disabled on production-like URL)",
          variantsRun: 0,
        };
        writeJson(STATE_FILE, state);
        console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> blocked(production OTP guard)`);
        continue;
      }

      // A2: Logout runs last on a throwaway second login so primary session stays alive
      let tokenForEndpoint = state.tokens?.primary || null;
      if (ep.isLogout) {
        const loginEp = plan.endpoints.find((e) => e.isLogin && !e.isDanger);
        if (!loginEp) {
          state.results[ep.id] = {
            status: "documented-only(danger)",
            reason: "would invalidate audit session (no login endpoint for throwaway token)",
            variantsRun: 0,
          };
          writeJson(STATE_FILE, state);
          console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> documented-only(danger)`);
          continue;
        }
        const scopesL = {
          isNonProd,
          captured: state.captured,
          env: dotEnv,
          envJson: envVars,
          folderVars: loginEp.folderVars || {},
          collectionVars: plan.collectionVars || {},
        };
        const { url: lUrl } = buildPathAndUrl(loginEp, baseUrl, scopesL);
        const { body: lBody, contentType: lCt } = buildBody(loginEp, scopesL);
        const lRes = await sendHttp({
          ep: loginEp,
          method: loginEp.method,
          url: lUrl,
          headers: { Accept: "application/json", ...(lCt ? { "Content-Type": lCt } : {}) },
          body: lBody,
          dangerIds,
          auditCreatedIds,
          otpCode,
          secrets: collectSecrets(dotEnv, state),
        });
        const throwawayTok = extractFieldRecursive(lRes?.rawJson, ["access_token", "accessToken", "token", "jwt"]);
        if (!lRes?.ok || (!throwawayTok && Object.keys(lRes?.cookies || {}).length === 0)) {
          state.results[ep.id] = {
            status: "documented-only(danger)",
            reason: "would invalidate audit session (throwaway login failed)",
            variantsRun: 0,
          };
          writeJson(STATE_FILE, state);
          console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> documented-only(danger)`);
          continue;
        }
        tokenForEndpoint = { accessToken: throwawayTok ? String(throwawayTok) : null, cookies: lRes.cookies || {} };
      }

      // A1: Resolve path ID safely — NEVER use collection hard-coded IDs or "1"
      let resolvedResourceId = null;
      if (ep.hasPathId) {
        const createdForRes = state.created[ep.resourceKey] || [];
        if (["PUT", "PATCH", "DELETE"].includes(ep.method)) {
          if (createdForRes.length === 0) {
            state.results[ep.id] = {
              status: `blocked(no audit-created ${ep.resourceKey} to mutate; its create endpoint failed or does not exist)`,
              variantsRun: 0,
            };
            writeJson(STATE_FILE, state);
            console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> blocked(no audit-created ${ep.resourceKey})`);
            continue;
          }
          resolvedResourceId = createdForRes[0].id;
        } else {
          // GET detail: prefer audit-created ID, else read-only ID from list GET, else generic captured.id
          resolvedResourceId =
            createdForRes[0]?.id ||
            state.captured[`${ep.resourceKey}_read_id`] ||
            state.captured[`${ep.resourceKey}_id`] ||
            state.captured.id ||
            null;
        }
      }

      const scopes = {
        isNonProd,
        captured: state.captured,
        env: dotEnv,
        envJson: envVars,
        folderVars: ep.folderVars || {},
        collectionVars: plan.collectionVars || {},
      };

      const records = [];
      const skippedVariants = [];
      const probes = [];
      let coreCount = 0;

      const runVariant = async (label, opts = {}) => {
        const category = opts.category || "core";
        if (category === "core" && coreCount >= maxCore) {
          skippedVariants.push(`${label}: core cap reached (${maxCore})`);
          return null;
        }

        const mergedScopes = { ...scopes, ...(opts.scopeOverrides || {}) };
        const { url, unresolved: urlUnres } = buildPathAndUrl(ep, baseUrl, mergedScopes, {
          extraQuery: opts.extraQuery || {},
          fakeIdValue: opts.fakeIdValue ?? null,
          resourceId: opts.fakeIdValue !== undefined ? null : resolvedResourceId,
        });
        const { body, contentType, unresolved: bodyUnres } = buildBody(ep, mergedScopes, {
          overrideBody: opts.overrideBody,
          formMode: opts.formMode || "valid",
          applyOtpOverride: Boolean(ep.isOtpVerify || opts.applyOtpOverride),
        });
        const headers = { Accept: "application/json" };
        const hdrUnres = [];
        for (const h of ep.headers || []) {
          if (h.key.toLowerCase() === "authorization") continue;
          const v = resolveTemplate(h.value, mergedScopes);
          hdrUnres.push(...findUnresolvedVars(v));
          headers[h.key] = v;
        }
        // B3: Apply Accept-Language AFTER collection headers so it is never overridden
        headers["Accept-Language"] = opts.locale || "en";
        if (contentType) headers["Content-Type"] = contentType;

        const allUnresolved = [...new Set([...urlUnres, ...bodyUnres, ...hdrUnres])];
        if (allUnresolved.length > 0) {
          return { unresolved: allUnresolved };
        }

        const u = new URL(url);
        applyAuthHeaders(headers, u, ep.auth, opts.tokenObj ?? tokenForEndpoint, dotEnv, config, opts.authMode || "valid");

        const secrets = collectSecrets(dotEnv, state);
        const res = await sendHttp({
          ep,
          method: ep.method,
          url: u.toString(),
          headers,
          body,
          dangerIds,
          auditCreatedIds,
          otpCode,
          secrets,
        });

        if (category === "core") coreCount++;
        if (res?.ok && res.rawJson) {
          applyCapturedFromResponse(ep, res.rawJson, state, auditCreatedIds, true);
        }

        records.push({
          variant: label,
          category,
          method: ep.method,
          url: maskString(u.toString(), otpCode, secrets),
          locale: opts.locale || "en",
          status: res.status,
          elapsedMs: res.elapsedMs,
          retries429: res.retries429 || 0,
          contentType: res.contentType,
          headers: res.headers,
          body: res.body,
          error: res.error || null,
        });
        return res;
      };

      try {
        // 1. Happy path
        let happy = await runVariant("happy");
        if (happy?.unresolved) {
          const msg = `blocked(unresolved variable(s): ${happy.unresolved.join(", ")}; provide in .audit/.env)`;
          state.results[ep.id] = { status: msg, variantsRun: 0 };
          writeJson(STATE_FILE, state);
          console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> ${msg}`);
          continue;
        }

        // Single 401 refresh retry
        if (happy?.status === 401 && !state.refreshedOnce && state.tokens?.primary?.refreshToken) {
          const refreshEp = plan.endpoints.find((e) => e.isRefresh && !e.isDanger);
          if (refreshEp) {
            state.refreshedOnce = true;
            const { url: rUrl } = buildPathAndUrl(refreshEp, baseUrl, scopes);
            const { body: rBody, contentType: rCt } = buildBody(refreshEp, scopes);
            const rRes = await sendHttp({
              ep: refreshEp,
              method: refreshEp.method,
              url: rUrl,
              headers: { Accept: "application/json", ...(rCt ? { "Content-Type": rCt } : {}) },
              body: rBody,
              dangerIds,
              auditCreatedIds,
              otpCode,
              secrets: collectSecrets(dotEnv, state),
            });
            if (rRes?.ok && rRes.rawJson) {
              applyCapturedFromResponse(refreshEp, rRes.rawJson, state, auditCreatedIds);
              happy = await runVariant("happy_after_refresh", { tokenObj: state.tokens.primary });
            }
          }
        }

        const happyStatus = happy?.status || 0;

        // 2. No auth (no header, no cookie)
        await runVariant("no_auth", { authMode: "none" });
        // 3. Invalid token
        await runVariant("invalid_token", { authMode: "invalid" });
        // 4. Wrong role
        if (state.tokens?.secondary) {
          await runVariant("wrong_role", { tokenObj: state.tokens.secondary });
        } else {
          skippedVariants.push("wrong_role: single role configured");
        }

        // 5. Body validation variants across ALL body modes (B3)
        let validationVariantTriggered = false;
        if (ep.body && !["GET", "HEAD"].includes(ep.method)) {
          if (ep.body.mode === "raw") {
            const parsedReq = tryParseJson(resolveTemplate(ep.body.raw || "", scopes));
            if (parsedReq && typeof parsedReq === "object" && !Array.isArray(parsedReq)) {
              await runVariant("empty_body", { overrideBody: {} });
              validationVariantTriggered = true;
              const keys = Object.keys(parsedReq);
              if (keys.length > 0 && keys.length <= 3) {
                for (const k of keys) {
                  const omitted = { ...parsedReq };
                  delete omitted[k];
                  await runVariant(`missing_${k}`, { overrideBody: omitted });
                }
              }
              const wrongTypes = {};
              for (const [k, v] of Object.entries(parsedReq)) {
                wrongTypes[k] = typeof v === "number" ? "not-a-number" : 999999;
              }
              await runVariant("wrong_types", { overrideBody: wrongTypes });
              if (ep.method === "POST" && !ep.isLogin && !ep.isOtpSend && !ep.isOtpVerify && !ep.isLogout) {
                await runVariant("duplicate_create");
              }
            } else {
              skippedVariants.push("body_variants: raw body is not a JSON object");
            }
          } else if (ep.body.mode === "urlencoded") {
            await runVariant("empty_body", { overrideBody: {} });
            validationVariantTriggered = true;
          } else if (ep.body.mode === "formdata") {
            const hasFile = (ep.body.fields || []).some((f) => f.type === "file");
            if (hasFile) {
              await runVariant("missing_file", { formMode: "missing_file" });
              await runVariant("wrong_file_type", { formMode: "wrong_file_type" });
              validationVariantTriggered = true;
            }
            await runVariant("empty_body", { overrideBody: {} });
          } else if (ep.body.mode === "graphql") {
            await runVariant("empty_graphql_vars", { formMode: "empty_graphql_vars" });
            validationVariantTriggered = true;
          }
        } else {
          skippedVariants.push("body_variants: no request body");
        }

        // 6. Non-existent & malformed ID using clearly fake IDs (A1, B3)
        if (ep.hasPathId) {
          const fakeId = /^[0-9a-f-]{32,36}$/i.test(String(resolvedResourceId || "")) ? FAKE_UUID : FAKE_INT_ID;
          await runVariant("non_existent_id", { fakeIdValue: fakeId });
          await runVariant("malformed_id", { fakeIdValue: "invalid-id-!@#" });
        } else {
          skippedVariants.push("id_variants: no path ID parameter");
        }

        // 7. Locale variants (separate allowance: ar vs en on 401 AND on validation 4xx)
        await runVariant("locale_ar_401", { category: "locale", authMode: "invalid", locale: "ar" });
        await runVariant("locale_en_401", { category: "locale", authMode: "invalid", locale: "en" });
        if (validationVariantTriggered) {
          await runVariant("locale_ar_validation", { category: "locale", overrideBody: {}, locale: "ar" });
          await runVariant("locale_en_validation", { category: "locale", overrideBody: {}, locale: "en" });
        }

        // 8. GET list probes (separate allowance; params sent individually per B8; disabled query params tested per B3)
        if (ep.method === "GET" && !ep.hasPathId) {
          const baseHash = crypto.createHash("md5").update(JSON.stringify(happy?.body || "")).digest("hex");
          const baseCount = Array.isArray(happy?.body)
            ? happy.body.length
            : Array.isArray(happy?.body?.data)
              ? happy.body.data.length
              : null;

          for (const [pLabel, q] of [
            ["pagination_limit_1", { limit: "1" }],
            ["pagination_per_page_1", { per_page: "1" }],
            ["pagination_oversized_limit", { limit: "9999" }],
            ["pagination_beyond_last", { page: "999999" }],
          ]) {
            const r = await runVariant(pLabel, { category: "probe", extraQuery: q });
            if (r && !r.unresolved) probes.push({ probe: pLabel, status: r.status });
          }

          // Test ALL collection query params including disabled ones (B3)
          for (const qItem of ep.query || []) {
            const validVal = qItem.value || "1";
            const rVal = await runVariant(`filter_valid_${qItem.key}`, { category: "probe", extraQuery: { [qItem.key]: validVal } });
            const rInv = await runVariant(`filter_invalid_${qItem.key}`, { category: "probe", extraQuery: { [qItem.key]: "__invalid__" } });
            const rEmp = await runVariant(`filter_empty_${qItem.key}`, { category: "probe", extraQuery: { [qItem.key]: "" } });
            probes.push({
              filter: qItem.key,
              disabledInCollection: qItem.disabled,
              validStatus: rVal?.status,
              invalidStatus: rInv?.status,
              emptyStatus: rEmp?.status,
            });
          }

          const documentedKeys = new Set((ep.query || []).map((q) => q.key));
          for (const [pKey, pVal] of UNDOCUMENTED_PROBES) {
            if (documentedKeys.has(pKey)) continue;
            const r = await runVariant(`undoc_${pKey}`, { category: "probe", extraQuery: { [pKey]: pVal } });
            if (r && !r.unresolved) {
              const h = crypto.createHash("md5").update(JSON.stringify(r.body || "")).digest("hex");
              const c = Array.isArray(r.body) ? r.body.length : Array.isArray(r.body?.data) ? r.body.data.length : null;
              if (h !== baseHash || c !== baseCount || r.status !== happyStatus) {
                probes.push({ undocumentedParam: pKey, effect: "changed_response", status: r.status });
              }
            }
          }
        }

        // B2: Honest status classification
        let finalStatus;
        if (happyStatus >= 200 && happyStatus < 400) finalStatus = "audited";
        else if (happyStatus === 401 || happyStatus === 403) finalStatus = `blocked(auth/permission: ${happyStatus})`;
        else if (happyStatus === 404) finalStatus = `failed(404 on resolved path)`;
        else if (happyStatus >= 500) finalStatus = `failed(server error ${happyStatus})`;
        else if (happyStatus === 0) finalStatus = `failed(network: ${happy?.error || "timeout"})`;
        else finalStatus = `failed(happy path returned ${happyStatus})`;

        const observedStatuses = [...new Set(records.map((r) => r.status))];

        writeJson(path.join(RAW_DIR, `${ep.id}.json`), {
          endpointId: ep.id,
          happyStatus,
          observedStatuses,
          records,
          skippedVariants,
          probes,
        });

        state.results[ep.id] = {
          status: finalStatus,
          happyStatus,
          observedStatuses,
          variantsRun: records.length,
          elapsedMs: happy?.elapsedMs || 0,
        };
        writeJson(STATE_FILE, state);
        console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> ${happyStatus} (${finalStatus}, ${records.length} reqs)`);
      } catch (err) {
        const status =
          err?.code === "BLOCKED_BY_DANGER_GUARD"
            ? "documented-only(danger)"
            : `failed(${err?.message || String(err)})`;
        state.results[ep.id] = { status, happyStatus: 0, observedStatuses: [], variantsRun: records.length };
        writeJson(STATE_FILE, state);
        console.log(`[${globalNum}/${total}] ${ep.method} ${ep.path} -> ${status}`);
      }
    }
  } finally {
    // B5: Cleanup always runs in try/finally unless running an auth-only smoke test
    if (flags.only !== "auth") {
      await runCleanup(plan, state, dotEnv, envVars, config, dangerIds, auditCreatedIds, otpCode);
    }
    state.completedAt = new Date().toISOString();
    writeJson(STATE_FILE, state);
  }

  const ok = printCoverage(plan, state, !flags.only && !flags.limit);
  if (!ok) process.exit(1);
}

async function cmdCleanup() {
  const plan = readJson(ENDPOINTS_FILE);
  const state = readJson(STATE_FILE);
  const dangerDoc = readJson(DANGER_FILE, { danger: [] });
  if (!plan || !state) {
    console.error("Missing endpoints.json or state.json.");
    process.exit(1);
  }
  const config = readJson(CONFIG_FILE, {});
  const dotEnv = loadDotEnv(DOTENV_FILE);
  const envJson = readJson(ENV_JSON_FILE, null);
  const envVars = {};
  for (const v of envJson?.environment?.values || envJson?.values || []) {
    if (v.key && v.enabled !== false) envVars[v.key] = v.value ?? "";
  }
  const dangerIds = new Set((dangerDoc.danger || []).map((d) => d.id));
  const auditCreatedIds = new Set(Object.values(state.created || {}).flat().map((x) => x.id));
  const otpCode = isNonProductionUrl(plan.baseUrl) ? dotEnv.OTP_CODE || "111111" : "";
  const c = await runCleanup(plan, state, dotEnv, envVars, config, dangerIds, auditCreatedIds, otpCode);
  console.log(`Cleanup: ${c.succeeded}/${c.attempted} deleted (${c.failed} failed, ${c.skipped} skipped)`);
}

function getCoverageCounts(plan, state) {
  const total = plan.endpoints.length;
  let audited = 0,
    documentedOnly = 0,
    blocked = 0,
    failed = 0,
    pending = 0;
  for (const ep of plan.endpoints) {
    const st = state.results?.[ep.id]?.status;
    if (!st) pending++;
    else if (st === "audited") audited++;
    else if (st.startsWith("documented-only")) documentedOnly++;
    else if (st.startsWith("blocked")) blocked++;
    else failed++;
  }
  return { total, audited, documentedOnly, blocked, failed, pending, accounted: audited + documentedOnly + blocked + failed };
}

function printCoverage(plan, state, strict = false) {
  const c = getCoverageCounts(plan, state);
  console.log(
    `\nCoverage: ${c.accounted} / ${c.total} accounted for (${c.audited} audited, ${c.documentedOnly} documented-only, ${c.blocked} blocked, ${c.failed} failed)`
  );
  if (state.cleanup) {
    console.log(
      `Cleanup: ${state.cleanup.succeeded}/${state.cleanup.attempted} audit-created resources deleted (${state.cleanup.failed} failed, ${state.cleanup.skipped} skipped)`
    );
  }
  if (strict && c.accounted !== c.total) {
    console.error(`ERROR: Coverage mismatch (${c.accounted} !== ${c.total}).`);
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Schema Inference, OpenAPI 3.1, TS Types & Digests (B7, C1, C2, C3)
// ---------------------------------------------------------------------------

function detectFormat(str) {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str)) return "uuid";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(str)) return "date-time";
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return "date";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) return "email";
  if (/^https?:\/\//i.test(str)) return "uri";
  return null;
}

// B7: Strict enum threshold (>= 20 samples, <= 10 distinct values, each >= 2 occurrences) & required (>= 3 samples, 100%)
function inferSchema(samples, source = "observed") {
  const valid = samples.filter((s) => s !== undefined);
  if (valid.length === 0) return { type: "unknown", source };
  let nullable = false;
  const nonNull = [];
  for (const v of valid) {
    if (v === null) nullable = true;
    else nonNull.push(v);
  }
  if (nonNull.length === 0) return { type: "null", nullable: true, source };

  const types = new Set(nonNull.map((v) => (Array.isArray(v) ? "array" : typeof v)));
  if (types.size > 1) return { type: [...types], nullable, source };
  const t = [...types][0];

  if (t === "string") {
    const counts = new Map();
    for (const s of nonNull) counts.set(s, (counts.get(s) || 0) + 1);
    const formats = new Set(nonNull.map(detectFormat).filter(Boolean));
    const node = { type: "string", nullable, source, sampleCount: nonNull.length };
    if (formats.size === 1) node.format = [...formats][0];
    if (
      nonNull.length >= 20 &&
      counts.size <= 10 &&
      [...counts.values()].every((c) => c >= 2) &&
      [...counts.keys()].every((s) => s.length <= 40)
    ) {
      node.enumCandidates = [...counts.keys()];
    }
    return node;
  }
  if (t === "number") {
    return {
      type: nonNull.every(Number.isInteger) ? "integer" : "number",
      nullable,
      source,
      min: Math.min(...nonNull),
      max: Math.max(...nonNull),
    };
  }
  if (t === "boolean") return { type: "boolean", nullable, source };
  if (t === "array") {
    const items = nonNull.flatMap((a) => a);
    return { type: "array", nullable, source, items: items.length ? inferSchema(items, source) : { type: "unknown", source } };
  }
  if (t === "object") {
    const keyCounts = {};
    const keyVals = {};
    for (const obj of nonNull) {
      for (const [k, v] of Object.entries(obj)) {
        keyCounts[k] = (keyCounts[k] || 0) + 1;
        if (!keyVals[k]) keyVals[k] = [];
        keyVals[k].push(v);
      }
    }
    const properties = {};
    const required = [];
    for (const [k, vals] of Object.entries(keyVals)) {
      properties[k] = inferSchema(vals, source);
      if (nonNull.length >= 3 && keyCounts[k] === nonNull.length) required.push(k);
    }
    return { type: "object", nullable, source, sampleCount: nonNull.length, required, properties };
  }
  return { type: "unknown", nullable, source };
}

function detectEnvelope(schema) {
  if (!schema || schema.type !== "object" || !schema.properties) return { style: "bare", dataSchema: schema };
  const keys = Object.keys(schema.properties);
  if (keys.includes("data")) {
    if (keys.includes("meta") || keys.includes("pagination")) {
      return { style: "data_meta", dataSchema: schema.properties.data };
    }
    if (keys.includes("status") || keys.includes("success") || keys.includes("message")) {
      return { style: "status_message_data", dataSchema: schema.properties.data };
    }
  }
  return { style: "bare", dataSchema: schema };
}

function compactFieldList(schema) {
  if (!schema || schema.type === "unknown") return "(none)";
  if (schema.type === "array") return `Array<${compactFieldList(schema.items)}>`;
  if (schema.type !== "object" || !schema.properties) return String(schema.type);
  const req = new Set(schema.required || []);
  return Object.entries(schema.properties)
    .map(([k, v]) => {
      const t = v.format || (v.type === "integer" ? "int" : Array.isArray(v.type) ? v.type.join("|") : v.type);
      return `${k}${req.has(k) ? "" : "?"}:${t}${v.nullable ? "|null" : ""}`;
    })
    .join(", ");
}

function schemaToOpenApi(schema) {
  if (!schema || schema.type === "unknown") return { type: "object" };
  if (schema.type === "null") return { type: "null" };
  const baseType = Array.isArray(schema.type) ? schema.type : schema.nullable ? [schema.type, "null"] : schema.type;
  const out = { type: baseType };
  if (schema.format) out.format = schema.format;
  if (schema.enumCandidates) out.enum = schema.enumCandidates;
  if (schema.type === "array") out.items = schemaToOpenApi(schema.items);
  if (schema.type === "object" && schema.properties) {
    out.properties = {};
    for (const [k, v] of Object.entries(schema.properties)) out.properties[k] = schemaToOpenApi(v);
    if (schema.required?.length) out.required = schema.required;
  }
  return out;
}

function schemaToTs(schema, indent = 2) {
  if (!schema) return "unknown";
  const pad = " ".repeat(indent);
  const closePad = " ".repeat(Math.max(0, indent - 2));
  const nullSuffix = schema.nullable ? " | null" : "";
  if (Array.isArray(schema.type)) return schema.type.join(" | ") + nullSuffix;
  if (schema.type === "string") {
    if (schema.enumCandidates?.length) {
      return schema.enumCandidates.map((v) => JSON.stringify(v)).join(" | ") + nullSuffix;
    }
    return "string" + nullSuffix;
  }
  if (schema.type === "integer" || schema.type === "number") return "number" + nullSuffix;
  if (schema.type === "boolean") return "boolean" + nullSuffix;
  if (schema.type === "null") return "null";
  if (schema.type === "array") return `Array<${schemaToTs(schema.items, indent)}>${nullSuffix}`;
  if (schema.type === "object" && schema.properties) {
    const reqSet = new Set(schema.required || []);
    const lines = Object.entries(schema.properties).map(([k, v]) => {
      const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
      const opt = reqSet.has(k) ? "" : "?";
      return `${pad}${safeKey}${opt}: ${schemaToTs(v, indent + 2)};`;
    });
    return `{\n${lines.join("\n")}\n${closePad}}${nullSuffix}`;
  }
  return "unknown";
}

function toPascal(str) {
  return (
    String(str || "Type")
      .replace(/[^a-zA-Z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join("") || "AuditType"
  );
}

function toYaml(obj, indent = 0) {
  const pad = " ".repeat(indent);
  if (obj === null || obj === undefined) return "null";
  if (typeof obj !== "object") return JSON.stringify(obj);
  if (Array.isArray(obj)) {
    if (obj.length === 0) return "[]";
    return obj
      .map((item) =>
        typeof item === "object" && item !== null
          ? `${pad}-\n${toYaml(item, indent + 2)}`
          : `${pad}- ${JSON.stringify(item)}`
      )
      .join("\n");
  }
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return "{}";
  return entries
    .map(([k, v]) => {
      const key = /^[A-Za-z0-9_/-]+$/.test(k) ? k : JSON.stringify(k);
      if (typeof v === "object" && v !== null) {
        if (Array.isArray(v) && v.length === 0) return `${pad}${key}: []`;
        if (!Array.isArray(v) && Object.keys(v).length === 0) return `${pad}${key}: {}`;
        return `${pad}${key}:\n${toYaml(v, indent + 2)}`;
      }
      return `${pad}${key}: ${JSON.stringify(v)}`;
    })
    .join("\n");
}

function cmdAnalyze() {
  const plan = readJson(ENDPOINTS_FILE);
  const state = readJson(STATE_FILE, { results: {} });
  if (!plan) {
    console.error("Missing .audit/endpoints.json. Run `plan` first.");
    process.exit(1);
  }
  const dotEnv = loadDotEnv(DOTENV_FILE);
  const otpCode = plan.isNonProduction ? dotEnv.OTP_CODE || "111111" : "";

  ensureDir(OUT_DIR);
  ensureDir(DIGEST_DIR);

  const openapiPaths = {};
  const tsBlocks = [
    "/* Auto-generated by postman-api-audit. Do not edit manually. */\n",
    "export interface ApiEnvelope<T> { status?: boolean | string; message?: string; data: T; meta?: Record<string, unknown>; }\n",
  ];
  const byFolder = {};

  // Global digest accumulators (C2)
  const globalDigest = {
    baseUrl: plan.baseUrl,
    isNonProduction: plan.isNonProduction,
    coverage: getCoverageCounts(plan, state),
    authFlow: state.bootstrap || null,
    envelopesObserved: {},
    paginationEndpoints: [],
    errorCatalog: {},
    localization: { arVsEnDiffs: [], localizedFieldPatterns: [], utf8ArabicObserved: false },
    rateLimitHeaders: [],
    slowEndpoints: [],
    noAuth2xxEndpoints: [],
    http200WithErrorBody: [],
    sensitiveFieldsInResponses: [],
    enums: [],
    complexScripts: [],
  };

  for (const ep of plan.endpoints) {
    const raw = readJson(path.join(RAW_DIR, `${ep.id}.json`), { records: [], skippedVariants: [], probes: [] });
    const resState = state.results[ep.id] || {
      status: ep.isDanger ? "documented-only(danger)" : "failed(not run)",
    };

    // Merge responses by status code (B7)
    const bodiesByStatus = {};
    const errorEntries = [];
    const arErrors = [];
    const enErrors = [];
    const testedRequiredFields = new Set();

    for (const rec of raw.records || []) {
      if (rec.headers?.["x-ratelimit-limit"] || rec.headers?.["retry-after"]) {
        globalDigest.rateLimitHeaders.push({ endpoint: `${ep.method} ${ep.path}`, headers: rec.headers });
      }
      if (rec.elapsedMs > 1000) {
        globalDigest.slowEndpoints.push({ endpoint: `${ep.method} ${ep.path}`, variant: rec.variant, elapsedMs: rec.elapsedMs });
      }
      if (rec.variant === "no_auth" && rec.status >= 200 && rec.status < 300) {
        globalDigest.noAuth2xxEndpoints.push(`${ep.method} ${ep.path}`);
      }
      if (rec.status === 200 && rec.body && typeof rec.body === "object" && (rec.body.error || rec.body.success === false)) {
        globalDigest.http200WithErrorBody.push(`${ep.method} ${ep.path}`);
      }
      if (rec.variant.startsWith("missing_") && rec.status >= 400 && rec.status < 500) {
        testedRequiredFields.add(rec.variant.replace(/^missing_/, ""));
      }
      if (rec.variant.startsWith("locale_ar_")) arErrors.push(rec.body);
      if (rec.variant.startsWith("locale_en_")) enErrors.push(rec.body);

      const stKey = String(rec.status || 0);
      if (rec.body && typeof rec.body === "object") {
        if (!bodiesByStatus[stKey]) bodiesByStatus[stKey] = [];
        bodiesByStatus[stKey].push(rec.body);
        const bodyStr = JSON.stringify(rec.body);
        if (/[\u0600-\u06FF]/.test(bodyStr)) globalDigest.localization.utf8ArabicObserved = true;
        if (/_(ar|en)"/.test(bodyStr)) globalDigest.localization.localizedFieldPatterns.push(`${ep.method} ${ep.path}`);
      }
      if (rec.status >= 400 || rec.status === 0) {
        const msg = typeof rec.body?.message === "string" ? rec.body.message : "";
        const errKey = `${rec.status}:${msg.slice(0, 60)}`;
        if (!globalDigest.errorCatalog[errKey]) {
          globalDigest.errorCatalog[errKey] = { status: rec.status, message: msg, count: 0, examples: [] };
        }
        globalDigest.errorCatalog[errKey].count++;
        if (globalDigest.errorCatalog[errKey].examples.length < 3) {
          globalDigest.errorCatalog[errKey].examples.push(`${ep.method} ${ep.path}`);
        }
        errorEntries.push({
          variant: rec.variant,
          status: rec.status,
          locale: rec.locale,
          sample: sanitizeValue(rec.body, { otpCode, maxArrayItems: 2 }),
        });
      }
    }

    if (arErrors[0] && enErrors[0] && JSON.stringify(arErrors[0]) !== JSON.stringify(enErrors[0])) {
      globalDigest.localization.arVsEnDiffs.push(`${ep.method} ${ep.path}`);
    }

    // Saved examples fallback
    const exampleByStatus = {};
    for (const ex of ep.savedExamples || []) {
      const parsed = tryParseJson(ex.body);
      if (parsed) {
        const k = String(ex.status || 200);
        if (!exampleByStatus[k]) exampleByStatus[k] = [];
        exampleByStatus[k].push(sanitizeValue(parsed, { otpCode, maxArrayItems: 2 }));
      }
    }

    const schemasByStatus = {};
    for (const [st, arr] of Object.entries(bodiesByStatus)) {
      schemasByStatus[st] = inferSchema(arr, "observed");
    }
    for (const [st, arr] of Object.entries(exampleByStatus)) {
      if (!schemasByStatus[st]) schemasByStatus[st] = inferSchema(arr, "saved-example");
    }

    const primaryStatusKey =
      Object.keys(schemasByStatus).find((k) => Number(k) >= 200 && Number(k) < 300) ||
      Object.keys(schemasByStatus)[0] ||
      "200";
    const primarySchema = schemasByStatus[primaryStatusKey] || { type: "unknown", source: "inferred" };
    const envInfo = detectEnvelope(primarySchema);
    globalDigest.envelopesObserved[envInfo.style] = (globalDigest.envelopesObserved[envInfo.style] || 0) + 1;

    // Collect verified enum candidates (B7)
    const collectEnums = (node, prefix) => {
      if (!node || typeof node !== "object") return;
      if (node.enumCandidates?.length) {
        globalDigest.enums.push({
          field: prefix,
          values: node.enumCandidates,
          sampleCount: node.sampleCount,
        });
      }
      if (node.properties) {
        for (const [k, v] of Object.entries(node.properties)) collectEnums(v, `${prefix}.${k}`);
      }
      if (node.items) collectEnums(node.items, `${prefix}[]`);
    };
    collectEnums(envInfo.dataSchema, `${ep.folderSlug}.${ep.resourceKey}`);

    // Request schema with tested required fields (B7)
    const reqJson = ep.body?.mode === "raw" ? tryParseJson(ep.body.raw) : null;
    const reqSchema = reqJson ? inferSchema([sanitizeValue(reqJson, { otpCode, maxArrayItems: 2 })], "saved-example") : null;
    if (reqSchema && reqSchema.type === "object") {
      reqSchema.required = [...testedRequiredFields];
      reqSchema.requiredNote = testedRequiredFields.size ? "observed via missing_<field> 4xx" : "unknown (not tested)";
    }

    // C1: Real OpenAPI 3.1 operation
    const oaPath = (ep.path || "/").replace(/:([A-Za-z0-9_]+)/g, "{$1}");
    if (!openapiPaths[oaPath]) openapiPaths[oaPath] = {};
    const parameters = [
      ...ep.pathVars.map((p) => ({ name: p.key, in: "path", required: true, schema: { type: "string" } })),
      ...ep.query.map((q) => ({ name: q.key, in: "query", required: false, schema: { type: "string" } })),
      ...ep.headers
        .filter((h) => !["authorization", "accept", "content-type"].includes(h.key.toLowerCase()))
        .map((h) => ({ name: h.key, in: "header", required: false, schema: { type: "string" } })),
    ];
    const oaResponses = {};
    for (const [st, sch] of Object.entries(schemasByStatus)) {
      oaResponses[st] = {
        description: Number(st) >= 200 && Number(st) < 300 ? "Success" : "Error",
        content: {
          "application/json": {
            schema: schemaToOpenApi(sch),
            example: sanitizeValue((bodiesByStatus[st] || exampleByStatus[st] || [])[0] || null, { otpCode, maxArrayItems: 2 }),
          },
        },
      };
    }
    if (Object.keys(oaResponses).length === 0) {
      oaResponses[String(resState.happyStatus || 200)] = { description: resState.status };
    }
    const opObj = {
      summary: ep.name,
      tags: [ep.folderSlug],
      description: ep.isDanger
        ? `DOCUMENTED-ONLY (DANGER ZONE): ${ep.dangerReason}. Behavior not verified live.`
        : ep.description || ep.name,
      ...(parameters.length ? { parameters } : {}),
      ...(reqSchema
        ? {
            requestBody: {
              content: { "application/json": { schema: schemaToOpenApi(reqSchema) } },
            },
          }
        : {}),
      responses: oaResponses,
      "x-audit-status": resState.status,
      "x-audit-danger": ep.isDanger,
      "x-audit-elapsed-ms": resState.elapsedMs || null,
    };
    openapiPaths[oaPath][ep.method.toLowerCase()] = opObj;

    // TypeScript types (unwrapped data + envelope)
    const typeBase = toPascal(`${ep.folderSlug}_${ep.method}_${ep.name}`);
    if (reqSchema) tsBlocks.push(`export type ${typeBase}Request = ${schemaToTs(reqSchema)};\n`);
    if (envInfo.dataSchema && envInfo.dataSchema.type !== "unknown") {
      tsBlocks.push(`export type ${typeBase}Data = ${schemaToTs(envInfo.dataSchema)};\n`);
      tsBlocks.push(
        envInfo.style === "bare"
          ? `export type ${typeBase}Response = ${typeBase}Data;\n`
          : `export type ${typeBase}Response = ApiEnvelope<${typeBase}Data>;\n`
      );
    }

    if (ep.complexScripts?.length) {
      globalDigest.complexScripts.push({ endpoint: `${ep.method} ${ep.path}`, scripts: ep.complexScripts });
    }

    // C3: Compact per-folder digest (one-line field lists, arrays <= 2 items, ~20 lines per endpoint)
    if (!byFolder[ep.folderSlug]) byFolder[ep.folderSlug] = [];
    byFolder[ep.folderSlug].push({
      id: ep.id,
      name: ep.name,
      method: ep.method,
      path: ep.path,
      status: resState.status,
      happyStatus: resState.happyStatus ?? null,
      observedStatuses: resState.observedStatuses || [],
      elapsedMs: resState.elapsedMs || null,
      auth: ep.auth?.type || "inherited",
      params: `path:[${ep.pathVars.map((p) => p.key).join(",")}] query:[${ep.query.map((q) => q.key).join(",")}]`,
      reqFields: reqSchema ? `${compactFieldList(reqSchema)} (${reqSchema.requiredNote})` : "(none)",
      resFields: `${compactFieldList(envInfo.dataSchema)} [envelope:${envInfo.style}, source:${primarySchema.source}]`,
      sample: sanitizeValue((bodiesByStatus[primaryStatusKey] || exampleByStatus[primaryStatusKey] || [])[0] || null, {
        otpCode,
        maxArrayItems: 2,
      }),
      errors: errorEntries.slice(0, 4).map((e) => ({ variant: e.variant, status: e.status, locale: e.locale, msg: e.sample?.message || null })),
      probes: (raw.probes || []).slice(0, 6),
      dangerNote: ep.isDanger ? `documented-only(danger): ${ep.dangerReason} — behavior not verified live` : null,
    });
  }

  const openapiDoc = {
    openapi: "3.1.0",
    info: { title: "Audited REST API", version: "1.0.0" },
    servers: plan.baseUrl ? [{ url: plan.baseUrl }] : [],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        apiKeyAuth: { type: "apiKey", in: "header", name: "X-API-Key" },
        cookieAuth: { type: "apiKey", in: "cookie", name: "session" },
      },
    },
    paths: openapiPaths,
  };

  fs.writeFileSync(path.join(OUT_DIR, "openapi.audit.yaml"), toYaml(openapiDoc) + "\n", "utf8");
  fs.writeFileSync(path.join(OUT_DIR, "api-types.ts"), tsBlocks.join("\n"), "utf8");
  writeJson(path.join(DIGEST_DIR, "_global.json"), globalDigest);

  for (const [folderSlug, items] of Object.entries(byFolder)) {
    writeJson(path.join(DIGEST_DIR, `${folderSlug}.json`), {
      folder: folderSlug,
      endpointCount: items.length,
      endpoints: items,
    });
  }

  console.log("Analyze complete:");
  console.log("  - docs/api-audit/openapi.audit.yaml");
  console.log("  - docs/api-audit/api-types.ts");
  console.log(`  - .audit/digest/_global.json + ${Object.keys(byFolder).length} folder digests`);
  printCoverage(plan, state, false);
}

// ---------------------------------------------------------------------------
// Command: verify-docs (C4 — leak scanner on docs/api-audit/**)
// ---------------------------------------------------------------------------

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function cmdVerifyDocs() {
  const dotEnv = loadDotEnv(DOTENV_FILE);
  const otpCode = dotEnv.OTP_CODE || "111111";
  const envSecrets = Object.entries(dotEnv)
    .filter(([k, v]) => v && v.length >= 6 && k !== "PHONE_PREFIX" && k !== "BASE_URL")
    .map(([k, v]) => ({ key: k, value: v }));

  const files = walkFiles(OUT_DIR);
  const findings = [];
  const jwtRe = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/;
  const bearerRe = /\bBearer\s+(?!<REDACTED>)[A-Za-z0-9._-]{20,}\b/;
  const unmaskedEmailRe = /\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  const unmaskedPhoneRe = /(?<!\d)(\+\d{1,3}|0\d)\d{8,12}(?!\d)/g;

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, idx) => {
      const ln = idx + 1;
      if (otpCode && line.includes(otpCode)) {
        findings.push(`${rel}:${ln} — raw OTP value leaked`);
      }
      if (jwtRe.test(line)) {
        findings.push(`${rel}:${ln} — JWT-looking token leaked`);
      }
      if (bearerRe.test(line)) {
        findings.push(`${rel}:${ln} — Bearer token leaked`);
      }
      for (const sec of envSecrets) {
        if (line.includes(sec.value)) {
          findings.push(`${rel}:${ln} — .audit/.env value (${sec.key}) leaked`);
        }
      }
      for (const m of line.matchAll(unmaskedEmailRe)) {
        if (!m[0].includes("***")) {
          findings.push(`${rel}:${ln} — unmasked email (${m[0]})`);
        }
      }
      for (const m of line.matchAll(unmaskedPhoneRe)) {
        if (!m[0].includes("*")) {
          findings.push(`${rel}:${ln} — unmasked phone-like number (${m[0]})`);
        }
      }
    });
  }

  if (findings.length > 0) {
    console.error(`verify-docs FAILED (${findings.length} leak(s)):`);
    for (const f of findings) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`verify-docs PASSED (${files.length} file(s) scanned, 0 leaks).`);
}

// ---------------------------------------------------------------------------
// Command: status [--json] (C5)
// ---------------------------------------------------------------------------

function cmdStatus(flags) {
  const plan = readJson(ENDPOINTS_FILE);
  const state = readJson(STATE_FILE);
  if (!plan || !state) {
    if (flags.json) console.log(JSON.stringify({ active: false }));
    else console.log("No active audit state found in .audit/. Run `plan` first.");
    return;
  }
  const c = getCoverageCounts(plan, state);
  if (flags.json) {
    console.log(
      JSON.stringify({
        active: true,
        startedAt: state.startedAt,
        completedAt: state.completedAt || null,
        ...c,
        cleanup: state.cleanup ? { attempted: state.cleanup.attempted, succeeded: state.cleanup.succeeded, failed: state.cleanup.failed } : null,
      })
    );
    return;
  }
  console.log(`Audit started: ${state.startedAt}`);
  console.log(`Completed: ${c.accounted} / ${c.total}`);
  printCoverage(plan, state, false);
}

// ---------------------------------------------------------------------------
// CLI Entrypoint
// ---------------------------------------------------------------------------

const [cmd, ...rest] = process.argv.slice(2);
const flags = parseFlags(rest);

switch (cmd) {
  case "check-collection":
    cmdCheckCollection();
    break;
  case "fetch-collection":
    await cmdFetchCollection();
    break;
  case "plan":
    cmdPlan();
    break;
  case "approve":
    cmdApprove();
    break;
  case "confirm-production":
    cmdConfirmProduction();
    break;
  case "run":
    await cmdRun(false, flags);
    break;
  case "resume":
    await cmdRun(true, flags);
    break;
  case "cleanup":
    await cmdCleanup();
    break;
  case "analyze":
    cmdAnalyze();
    break;
  case "verify-docs":
    cmdVerifyDocs();
    break;
  case "status":
    cmdStatus(flags);
    break;
  default:
    console.log(
      "Usage: node audit-runner.mjs <check-collection|fetch-collection|plan|approve|confirm-production|run|resume|cleanup|analyze|verify-docs|status>"
    );
    process.exit(1);
}
