import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOOK_PATH = path.join(__dirname, "quota-guard.mjs");

function makeTempRepo(configObj) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quota-guard-test-"));
  if (configObj) {
    const agentsDir = path.join(dir, ".agents");
    fs.mkdirSync(agentsDir, { recursive: true });
    fs.writeFileSync(
      path.join(agentsDir, "quota-guard.config.json"),
      JSON.stringify(configObj, null, 2),
      "utf8"
    );
  }
  return dir;
}

function cleanupDir(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup race on Windows
  }
}

function runHook(payload, extraEnv = {}) {
  const input = typeof payload === "string" ? payload : JSON.stringify(payload);
  const res = spawnSync(process.execPath, [HOOK_PATH], {
    input,
    encoding: "utf8",
    timeout: 8000,
    env: { ...process.env, ...extraEnv },
  });

  assert.equal(res.status, 0, `Expected exit 0, got ${res.status}. stderr: ${res.stderr}`);
  const lines = res.stdout.trim().split(/\r?\n/).filter(Boolean);
  assert.equal(lines.length, 1, `stdout must be exactly 1 JSON line, got: ${JSON.stringify(res.stdout)}`);
  return JSON.parse(lines[0]);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

describe("quota-guard hook", () => {
  it("1. classifies positive quota/rate-limit/overloaded errors and rejects false positives", () => {
    const positives = [
      { terminationReason: "MAX_TOKEN_BUDGET_EXCEEDED", error: "", expected: "hard_quota" },
      { terminationReason: "ERROR", error: "Daily quota exceeded for project", expected: "hard_quota" },
      { terminationReason: "ERROR", error: "Insufficient credits on account", expected: "hard_quota" },
      { terminationReason: "ERROR", error: "RESOURCE_EXHAUSTED: monthly quota limit reached", expected: "hard_quota" },
      { terminationReason: "ERROR", error: "HTTP 429 Too Many Requests", expected: "rate_limit" },
      { terminationReason: "ERROR", error: "Rate limit exceeded, retry in 20s", expected: "rate_limit" },
      { terminationReason: "ERROR", error: "HTTP 503 Service Unavailable", expected: "overloaded" },
      { terminationReason: "ERROR", error: "The model is currently overloaded", expected: "overloaded" },
      { terminationReason: "ERROR", error: "API capacity exceeded", expected: "overloaded" },
    ];

    for (const tc of positives) {
      const dir = makeTempRepo({ escalation: { threshold: 1, windowSeconds: 120, maxCooldownSeconds: 900 } });
      try {
        const out = runHook({
          hookEventName: "Stop",
          terminationReason: tc.terminationReason,
          error: tc.error,
          modelName: "hydrogen-medium",
          cwd: dir,
        });
        assert.deepEqual(out, {});
        const cp = readJson(path.join(dir, ".ai", "checkpoint.json"));
        assert.equal(cp.paused, true, `Expected pause for: ${tc.error || tc.terminationReason}`);
        assert.equal(cp.errorClass, tc.expected);
      } finally {
        cleanupDir(dir);
      }
    }

    const negatives = [
      "disk capacity full on /var/tmp",
      "credit card validation failed",
      "continue refactoring the auth module",
      "TypeScript overloaded method signature mismatch",
      "ENOSPC: no space left on device",
    ];

    for (const errText of negatives) {
      const dir = makeTempRepo({ escalation: { threshold: 1, windowSeconds: 120, maxCooldownSeconds: 900 } });
      try {
        const out = runHook({
          hookEventName: "Stop",
          terminationReason: "ERROR",
          error: errText,
          modelName: "hydrogen-medium",
          cwd: dir,
        });
        assert.deepEqual(out, {});
        assert.equal(
          fs.existsSync(path.join(dir, ".ai", "checkpoint.json")),
          false,
          `False positive pause triggered on: "${errText}"`
        );
      } finally {
        cleanupDir(dir);
      }
    }
  });

  it("2. pauses immediately on hard_quota with schemaVersion 2, resumeAfter, fallbackModels, and optional context", () => {
    const dir = makeTempRepo({
      fallbackModels: ["neon-medium", "hydrogen-medium"],
      cooldownSeconds: { hard_quota: 1800, rate_limit: 60, overloaded: 30 },
    });
    try {
      const before = Date.now();
      const out = runHook({
        hookEventName: "Stop",
        terminationReason: "ERROR",
        error: "Monthly quota exhausted for this API key",
        modelName: "hydrogen-medium",
        lastUserInput: "build checkout feature",
        lastToolCall: "edit_file",
        currentStep: 7,
        cwd: dir,
      });
      assert.deepEqual(out, {});

      const cp = readJson(path.join(dir, ".ai", "checkpoint.json"));
      assert.equal(cp.schemaVersion, 2);
      assert.equal(cp.paused, true);
      assert.equal(cp.errorClass, "hard_quota");
      assert.equal(cp.modelName, "hydrogen-medium");
      assert.equal(cp.lastToolCall, "edit_file");
      assert.equal(cp.currentStep, 7);
      assert.deepEqual(cp.fallbackModels, ["neon-medium", "hydrogen-medium"]);

      const resumeMs = Date.parse(cp.resumeAfter);
      assert.ok(Number.isFinite(resumeMs));
      const deltaSec = (resumeMs - before) / 1000;
      assert.ok(deltaSec >= 1795 && deltaSec <= 1810, `Expected ~1800s cooldown, got ${deltaSec}s`);
    } finally {
      cleanupDir(dir);
    }
  });

  it("3. escalates transient rate_limit errors (does not pause on 1st or 2nd, pauses on 3rd; clean Stop resets)", () => {
    const dir = makeTempRepo();
    try {
      const stopRateLimit = () =>
        runHook({
          hookEventName: "Stop",
          terminationReason: "ERROR",
          error: "HTTP 429 rate limit exceeded",
          modelName: "hydrogen-medium",
          cwd: dir,
        });

      // 1st error -> not paused
      stopRateLimit();
      let cp = readJson(path.join(dir, ".ai", "checkpoint.json"));
      assert.equal(cp.paused, false);
      assert.equal(cp.consecutiveErrors, 1);

      // Clean Stop resets counter
      runHook({
        hookEventName: "Stop",
        terminationReason: "NO_TOOL_CALL",
        error: "",
        modelName: "hydrogen-medium",
        cwd: dir,
      });
      cp = readJson(path.join(dir, ".ai", "checkpoint.json"));
      assert.equal(cp.consecutiveErrors, 0);

      // Now trigger 3 consecutive rate_limit errors
      stopRateLimit();
      assert.equal(readJson(path.join(dir, ".ai", "checkpoint.json")).paused, false);
      stopRateLimit();
      assert.equal(readJson(path.join(dir, ".ai", "checkpoint.json")).paused, false);
      stopRateLimit();
      cp = readJson(path.join(dir, ".ai", "checkpoint.json"));
      assert.equal(cp.paused, true);
      assert.equal(cp.consecutiveErrors, 3);
      assert.equal(cp.errorClass, "rate_limit");
    } finally {
      cleanupDir(dir);
    }
  });

  it("4. blocks PreInvocation while paused with remaining time and fallback model suggestions", () => {
    const dir = makeTempRepo({ fallbackModels: ["neon-medium", "hydrogen-medium"] });
    try {
      runHook({
        hookEventName: "Stop",
        terminationReason: "ERROR",
        error: "Daily quota exceeded",
        modelName: "hydrogen-medium",
        cwd: dir,
      });

      const out = runHook({
        hookEventName: "PreInvocation",
        modelName: "hydrogen-medium",
        lastUserInput: "continue refactoring the auth module",
        cwd: dir,
      });

      assert.equal(out.terminationBehavior, "terminate");
      const msg = out.injectSteps?.[0]?.errorMessage?.userMessage || "";
      assert.match(msg, /about \d+[hms]/i, `Expected human remaining time in: ${msg}`);
      assert.match(msg, /Switch to: neon-medium\./, `Expected fallback suggestion in: ${msg}`);
      assert.doesNotMatch(msg, /Switch to:.*hydrogen-medium/, "Should not suggest the paused model itself");
    } finally {
      cleanupDir(dir);
    }
  });

  it("5. unlocks via /resume, model switch, and cooldown expiry; does NOT unlock on 'continue refactoring'", () => {
    // 5a. Explicit /resume (and verify "continue refactoring" does NOT unlock)
    const dir1 = makeTempRepo();
    try {
      runHook({
        hookEventName: "Stop",
        terminationReason: "MAX_TOKEN_BUDGET_EXCEEDED",
        error: "",
        modelName: "hydrogen-medium",
        lastUserInput: "build profile page",
        cwd: dir1,
      });

      const blocked = runHook({
        hookEventName: "PreInvocation",
        modelName: "hydrogen-medium",
        lastUserInput: "continue refactoring the auth module",
        cwd: dir1,
      });
      assert.equal(blocked.terminationBehavior, "terminate");

      const blocked2 = runHook({
        hookEventName: "PreInvocation",
        modelName: "hydrogen-medium",
        lastUserInput: "please resume the refactor",
        cwd: dir1,
      });
      assert.equal(blocked2.terminationBehavior, "terminate");

      const unlocked = runHook({
        hookEventName: "PreInvocation",
        modelName: "hydrogen-medium",
        lastUserInput: "  /RESUME  ",
        cwd: dir1,
      });
      assert.equal(unlocked.terminationBehavior, undefined);
      assert.match(unlocked.injectSteps[0].systemMessage.systemMessage, /via user-resume/);
      assert.equal(readJson(path.join(dir1, ".ai", "checkpoint.json")).paused, false);
    } finally {
      cleanupDir(dir1);
    }

    // 5b. Model switch
    const dir2 = makeTempRepo();
    try {
      runHook({
        hookEventName: "Stop",
        terminationReason: "MAX_TOKEN_BUDGET_EXCEEDED",
        error: "",
        modelName: "hydrogen-medium",
        cwd: dir2,
      });
      const unlocked = runHook({
        hookEventName: "PreInvocation",
        modelName: "neon-medium",
        lastUserInput: "keep working",
        cwd: dir2,
      });
      assert.equal(unlocked.terminationBehavior, undefined);
      assert.match(unlocked.injectSteps[0].systemMessage.systemMessage, /via model-switch/);
    } finally {
      cleanupDir(dir2);
    }

    // 5c. Cooldown expiry
    const dir3 = makeTempRepo();
    try {
      const aiDir = path.join(dir3, ".ai");
      fs.mkdirSync(aiDir, { recursive: true });
      fs.writeFileSync(
        path.join(aiDir, "checkpoint.json"),
        JSON.stringify({
          schemaVersion: 2,
          paused: true,
          errorClass: "rate_limit",
          modelName: "hydrogen-medium",
          timestamp: new Date(Date.now() - 120_000).toISOString(),
          resumeAfter: new Date(Date.now() - 5_000).toISOString(),
          lastUserInput: "build cart",
        }),
        "utf8"
      );

      const unlocked = runHook({
        hookEventName: "PreInvocation",
        modelName: "hydrogen-medium",
        lastUserInput: "keep going",
        cwd: dir3,
      });
      assert.equal(unlocked.terminationBehavior, undefined);
      assert.match(unlocked.injectSteps[0].systemMessage.systemMessage, /via cooldown-expired/);
      assert.equal(readJson(path.join(aiDir, "checkpoint.json")).paused, false);
    } finally {
      cleanupDir(dir3);
    }
  });

  it("6. parses Retry-After header and natural-language wait durations", () => {
    const futureDate = new Date(Date.now() + 90_000).toUTCString();
    const cases = [
      { error: "HTTP 429. Retry-After: 45", minSec: 40, maxSec: 50 },
      { error: "HTTP 429 rate limit, retry in 30s", minSec: 25, maxSec: 35 },
      { error: "Too many requests, try again in 2 minutes", minSec: 115, maxSec: 125 },
      { error: `HTTP 429. Retry-After: ${futureDate}`, minSec: 80, maxSec: 95 },
    ];

    for (const tc of cases) {
      const dir = makeTempRepo({ escalation: { threshold: 1, windowSeconds: 120, maxCooldownSeconds: 900 } });
      try {
        const before = Date.now();
        runHook({
          hookEventName: "Stop",
          terminationReason: "ERROR",
          error: tc.error,
          modelName: "hydrogen-medium",
          cwd: dir,
        });
        const cp = readJson(path.join(dir, ".ai", "checkpoint.json"));
        const deltaSec = (Date.parse(cp.resumeAfter) - before) / 1000;
        assert.ok(
          deltaSec >= tc.minSec && deltaSec <= tc.maxSec,
          `For "${tc.error}", expected ${tc.minSec}-${tc.maxSec}s, got ${deltaSec}s`
        );
      } finally {
        cleanupDir(dir);
      }
    }
  });

  it("7. quarantines corrupt checkpoint.json and fails open", () => {
    const dir = makeTempRepo();
    try {
      const aiDir = path.join(dir, ".ai");
      fs.mkdirSync(aiDir, { recursive: true });
      fs.writeFileSync(path.join(aiDir, "checkpoint.json"), "{ this is not valid json", "utf8");

      const out = runHook({
        hookEventName: "PreInvocation",
        modelName: "hydrogen-medium",
        lastUserInput: "hello",
        cwd: dir,
      });
      assert.deepEqual(out, {});

      const files = fs.readdirSync(aiDir);
      assert.ok(
        files.some((f) => f.startsWith("checkpoint.json.corrupt-")),
        `Expected quarantined corrupt file in ${files.join(", ")}`
      );
      assert.ok(fs.existsSync(path.join(aiDir, "hook-errors.log")));
    } finally {
      cleanupDir(dir);
    }
  });

  it("8. handles empty stdin, invalid JSON, and invalid payload shapes fail-open with exit 0", () => {
    assert.deepEqual(runHook(""), {});
    assert.deepEqual(runHook("   "), {});
    assert.deepEqual(runHook("{broken"), {});
    assert.deepEqual(runHook("[]"), {});
    assert.deepEqual(runHook({ hookEventName: 123 }), {});
    assert.deepEqual(runHook({ hookEventName: "UnknownEvent" }), {});
  });

  it("9. rotates progress.log when exceeding maxLogBytes", () => {
    const dir = makeTempRepo({ maxLogBytes: 256 });
    try {
      const aiDir = path.join(dir, ".ai");
      fs.mkdirSync(aiDir, { recursive: true });
      fs.writeFileSync(path.join(aiDir, "progress.log"), "X".repeat(300) + "\n", "utf8");

      runHook({
        hookEventName: "Stop",
        terminationReason: "MAX_TOKEN_BUDGET_EXCEEDED",
        error: "",
        modelName: "hydrogen-medium",
        cwd: dir,
      });

      assert.ok(fs.existsSync(path.join(aiDir, "progress.log.1")), "Expected rotated progress.log.1");
      const currentSize = fs.statSync(path.join(aiDir, "progress.log")).size;
      assert.ok(currentSize < 300, `Expected fresh rotated progress.log, got ${currentSize} bytes`);
    } finally {
      cleanupDir(dir);
    }
  });

  it("10. recovers stale lock files older than 5 seconds", () => {
    const dir = makeTempRepo();
    try {
      const aiDir = path.join(dir, ".ai");
      fs.mkdirSync(aiDir, { recursive: true });
      const lockPath = path.join(aiDir, "checkpoint.lock");
      fs.writeFileSync(lockPath, JSON.stringify({ pid: 999999, ts: Date.now() - 20_000 }), "utf8");
      const oldTime = new Date(Date.now() - 10_000);
      fs.utimesSync(lockPath, oldTime, oldTime);

      const out = runHook({
        hookEventName: "Stop",
        terminationReason: "MAX_TOKEN_BUDGET_EXCEEDED",
        error: "",
        modelName: "hydrogen-medium",
        cwd: dir,
      });
      assert.deepEqual(out, {});
      assert.equal(fs.existsSync(lockPath), false, "Lock file should be released after recovery");
      assert.equal(readJson(path.join(aiDir, "checkpoint.json")).paused, true);
    } finally {
      cleanupDir(dir);
    }
  });

  it("11. warns once when modelName is missing and treats as same model", () => {
    const dir = makeTempRepo();
    try {
      runHook({
        hookEventName: "Stop",
        terminationReason: "MAX_TOKEN_BUDGET_EXCEEDED",
        error: "",
        cwd: dir,
      });

      const blocked1 = runHook({
        hookEventName: "PreInvocation",
        lastUserInput: "hello",
        cwd: dir,
      });
      assert.equal(blocked1.terminationBehavior, "terminate");

      const blocked2 = runHook({
        hookEventName: "PreInvocation",
        lastUserInput: "hello again",
        cwd: dir,
      });
      assert.equal(blocked2.terminationBehavior, "terminate");

      const logText = fs.readFileSync(path.join(dir, ".ai", "progress.log"), "utf8");
      const warnMatches = logText.match(/\[WARN\] modelName missing/g) || [];
      assert.equal(warnMatches.length, 1, `Expected warning logged once, got ${warnMatches.length}`);
    } finally {
      cleanupDir(dir);
    }
  });

  it("12. reads legacy v1 checkpoints gracefully", () => {
    const dir = makeTempRepo();
    try {
      const aiDir = path.join(dir, ".ai");
      fs.mkdirSync(aiDir, { recursive: true });
      fs.writeFileSync(
        path.join(aiDir, "checkpoint.json"),
        JSON.stringify({
          paused: true,
          reason: "quota_or_rate_limit",
          timestamp: new Date().toISOString(),
          modelName: "hydrogen-medium",
          lastUserInput: "old v1 task",
        }),
        "utf8"
      );

      const blocked = runHook({
        hookEventName: "PreInvocation",
        modelName: "hydrogen-medium",
        lastUserInput: "still going",
        cwd: dir,
      });
      assert.equal(blocked.terminationBehavior, "terminate");

      const unlocked = runHook({
        hookEventName: "PreInvocation",
        modelName: "neon-medium",
        lastUserInput: "switched",
        cwd: dir,
      });
      assert.equal(unlocked.terminationBehavior, undefined);
      assert.equal(readJson(path.join(aiDir, "checkpoint.json")).schemaVersion, 2);
    } finally {
      cleanupDir(dir);
    }
  });
});
