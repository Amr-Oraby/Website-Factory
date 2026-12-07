#!/usr/bin/env node
/**
 * Antigravity Quota & Rate-Limit Circuit Breaker Hook (v2)
 *
 * Wired in `.agents/hooks.json` for `Stop` and `PreInvocation`.
 * Reads one JSON payload from stdin and writes exactly one JSON object to stdout.
 * Always fails open on unexpected errors so a hook bug never blocks the agent.
 */

import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Built-in error classification patterns (tuned to avoid false positives on
// unrelated phrases like "disk capacity full" or "credit card validation failed").
const ERROR_PATTERNS = {
  hard_quota: [
    /\bmax[_\s-]?token[_\s-]?budget[_\s-]?exceeded\b/i,
    /\b(?:daily|monthly|billing|api|token|account)?\s*quota\s+(?:exceeded|exhausted|reached|depleted)\b/i,
    /\b(?:insufficient|out\s+of|no\s+remaining)\s+(?:credits?|quota|api\s+balance)\b/i,
    /\b(?:api\s+)?credits?\s+(?:exhausted|depleted|exceeded|finished|ran\s+out)\b/i,
    /\b(?:usage|billing|spend|token)\s+limit\s+(?:reached|exceeded)\b/i,
    /\bresource[_\s-]?exhausted\b.*\b(?:quota|credits?|limit|budget)\b/i,
    /\b(?:quota|credits?|limit|budget)\b.*\bresource[_\s-]?exhausted\b/i,
  ],
  rate_limit: [
    /\b(?:http\s*)?429\b/i,
    /\brate[\s_-]?limit(?:ed|ing)?\b/i,
    /\btoo\s+many\s+requests\b/i,
    /\brequests?\s+per\s+(?:minute|second|hour|day)\s+(?:limit|exceeded)\b/i,
  ],
  overloaded: [
    /\b(?:http\s*)?503\b/i,
    /\boverloaded_error\b/i,
    /\b(?:model|server|service|api|backend|upstream)\s+(?:is\s+)?(?:currently\s+)?overloaded\b/i,
    /\b(?:model|server|service|api|backend|upstream)\s+(?:is\s+)?(?:at\s+)?capacity(?:\s+(?:exceeded|reached|full))?\b/i,
    /\b(?:api|model|server|service)\s+capacity\s+(?:exceeded|reached)\b/i,
    /\bservice\s+unavailable\b/i,
  ],
};

const DEFAULT_CONFIG = {
  cooldownSeconds: {
    rate_limit: 60,
    overloaded: 30,
    hard_quota: 3600,
  },
  escalation: {
    threshold: 3,
    windowSeconds: 120,
    maxCooldownSeconds: 900,
  },
  extraPatterns: {
    hard_quota: [],
    rate_limit: [],
    overloaded: [],
  },
  fallbackModels: [],
  resumeCommands: ["/resume", "/unlock", "resume", "unlock"],
  maxLogBytes: 262144,
  notify: {
    enabled: false,
    webhookEnv: "",
    telegramBotTokenEnv: "",
    telegramChatIdEnv: "",
    desktop: false,
    timeoutMs: 3000,
  },
};

const LOCK_RETRY_MS = 50;
const LOCK_MAX_WAIT_MS = 1000;
const LOCK_STALE_MS = 5000;
const SLEEP_BUFFER = new Int32Array(new SharedArrayBuffer(4));

function sleepSync(ms) {
  Atomics.wait(SLEEP_BUFFER, 0, 0, ms);
}

function emit(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8").trim();
  } catch {
    return "";
  }
}

function resolveRepoRoot(payload) {
  if (payload && typeof payload.cwd === "string" && payload.cwd.trim()) {
    return payload.cwd;
  }
  if (
    payload &&
    Array.isArray(payload.workspacePaths) &&
    typeof payload.workspacePaths[0] === "string" &&
    payload.workspacePaths[0].trim()
  ) {
    return payload.workspacePaths[0];
  }
  return path.resolve(__dirname, "..", "..");
}

function appendLogWithRotation(logPath, line, maxLogBytes = DEFAULT_CONFIG.maxLogBytes) {
  try {
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    if (fs.existsSync(logPath)) {
      const stat = fs.statSync(logPath);
      if (stat.size >= maxLogBytes) {
        const backupPath = `${logPath}.1`;
        try {
          fs.renameSync(logPath, backupPath);
        } catch {
          // On Windows, renameSync can fail if backup is locked; fall back to copy + truncate
          try {
            fs.copyFileSync(logPath, backupPath);
            fs.truncateSync(logPath, 0);
          } catch {
            // Best effort only
          }
        }
      }
    }
    fs.appendFileSync(logPath, `${line}\n`, "utf8");
  } catch {
    // Logging must never crash the hook
  }
}

function logHookError(errorLogPath, message, maxLogBytes = DEFAULT_CONFIG.maxLogBytes) {
  const now = new Date().toISOString();
  appendLogWithRotation(errorLogPath, `[${now}] ${message}`, maxLogBytes);
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function loadConfig(repoRoot, errorLogPath) {
  const configPath = path.join(repoRoot, ".agents", "quota-guard.config.json");
  const config = structuredClone(DEFAULT_CONFIG);

  if (!fs.existsSync(configPath)) {
    return config;
  }

  let rawObj;
  try {
    rawObj = JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch (err) {
    logHookError(errorLogPath, `[WARN] Invalid quota-guard.config.json: ${err.message}`);
    return config;
  }

  if (!isPlainObject(rawObj)) {
    logHookError(errorLogPath, "[WARN] quota-guard.config.json must be a JSON object");
    return config;
  }

  const warn = (field) =>
    logHookError(errorLogPath, `[WARN] Invalid config field '${field}', using default`);

  if (rawObj.cooldownSeconds !== undefined) {
    if (isPlainObject(rawObj.cooldownSeconds)) {
      for (const key of ["rate_limit", "overloaded", "hard_quota"]) {
        const val = rawObj.cooldownSeconds[key];
        if (val !== undefined) {
          if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
            config.cooldownSeconds[key] = val;
          } else {
            warn(`cooldownSeconds.${key}`);
          }
        }
      }
    } else {
      warn("cooldownSeconds");
    }
  }

  if (rawObj.escalation !== undefined) {
    if (isPlainObject(rawObj.escalation)) {
      for (const [key, min] of [
        ["threshold", 1],
        ["windowSeconds", 1],
        ["maxCooldownSeconds", 1],
      ]) {
        const val = rawObj.escalation[key];
        if (val !== undefined) {
          if (typeof val === "number" && Number.isFinite(val) && val >= min) {
            config.escalation[key] = val;
          } else {
            warn(`escalation.${key}`);
          }
        }
      }
    } else {
      warn("escalation");
    }
  }

  if (rawObj.extraPatterns !== undefined) {
    if (isPlainObject(rawObj.extraPatterns)) {
      for (const key of ["hard_quota", "rate_limit", "overloaded"]) {
        const arr = rawObj.extraPatterns[key];
        if (arr !== undefined) {
          if (Array.isArray(arr) && arr.every((s) => typeof s === "string")) {
            config.extraPatterns[key] = arr;
          } else {
            warn(`extraPatterns.${key}`);
          }
        }
      }
    } else {
      warn("extraPatterns");
    }
  }

  if (rawObj.fallbackModels !== undefined) {
    if (
      Array.isArray(rawObj.fallbackModels) &&
      rawObj.fallbackModels.every((s) => typeof s === "string" && s.trim().length > 0)
    ) {
      config.fallbackModels = rawObj.fallbackModels.map((s) => s.trim());
    } else {
      warn("fallbackModels");
    }
  }

  if (rawObj.resumeCommands !== undefined) {
    if (
      Array.isArray(rawObj.resumeCommands) &&
      rawObj.resumeCommands.length > 0 &&
      rawObj.resumeCommands.every((s) => typeof s === "string" && s.trim().length > 0)
    ) {
      config.resumeCommands = rawObj.resumeCommands.map((s) => s.trim().toLowerCase());
    } else {
      warn("resumeCommands");
    }
  }

  if (rawObj.maxLogBytes !== undefined) {
    if (
      typeof rawObj.maxLogBytes === "number" &&
      Number.isFinite(rawObj.maxLogBytes) &&
      rawObj.maxLogBytes >= 128
    ) {
      config.maxLogBytes = Math.floor(rawObj.maxLogBytes);
    } else {
      warn("maxLogBytes");
    }
  }

  if (rawObj.notify !== undefined) {
    if (isPlainObject(rawObj.notify)) {
      for (const key of ["enabled", "desktop"]) {
        if (rawObj.notify[key] !== undefined) {
          if (typeof rawObj.notify[key] === "boolean") {
            config.notify[key] = rawObj.notify[key];
          } else {
            warn(`notify.${key}`);
          }
        }
      }
      for (const key of ["webhookEnv", "telegramBotTokenEnv", "telegramChatIdEnv"]) {
        if (rawObj.notify[key] !== undefined) {
          if (typeof rawObj.notify[key] === "string") {
            config.notify[key] = rawObj.notify[key].trim();
          } else {
            warn(`notify.${key}`);
          }
        }
      }
      if (rawObj.notify.timeoutMs !== undefined) {
        const t = rawObj.notify.timeoutMs;
        if (typeof t === "number" && Number.isFinite(t) && t >= 100 && t <= 5000) {
          config.notify.timeoutMs = Math.floor(t);
        } else {
          warn("notify.timeoutMs");
        }
      }
    } else {
      warn("notify");
    }
  }

  return config;
}

function compilePatterns(extraList, errorLogPath) {
  const compiled = [];
  for (const src of extraList || []) {
    try {
      compiled.push(new RegExp(src, "i"));
    } catch (err) {
      logHookError(errorLogPath, `[WARN] Invalid extra regex '${src}': ${err.message}`);
    }
  }
  return compiled;
}

function classifyError(terminationReason, errorText, config, errorLogPath) {
  const reason = String(terminationReason || "").trim();
  const err = String(errorText || "").trim();

  if (reason === "MAX_TOKEN_BUDGET_EXCEEDED") {
    return "hard_quota";
  }

  const text = `${reason} ${err}`.trim();
  if (!text) return "none";

  for (const cls of ["hard_quota", "rate_limit", "overloaded"]) {
    const patterns = [
      ...ERROR_PATTERNS[cls],
      ...compilePatterns(config.extraPatterns?.[cls], errorLogPath),
    ];
    if (patterns.some((re) => re.test(text))) {
      return cls;
    }
  }

  return "none";
}

function isResumeCommand(input, resumeCommands) {
  const normalized = String(input || "").trim().toLowerCase();
  if (!normalized) return false;
  return resumeCommands.some((cmd) => cmd.toLowerCase() === normalized);
}

function parseRetryAfterSeconds(errorText, nowMs = Date.now()) {
  const text = String(errorText || "");
  if (!text) return null;

  // 1. Header style: "Retry-After: 45" or "retry-after=120"
  const headerNum = text.match(/retry[-_\s]?after\s*[:=]\s*(\d+(?:\.\d+)?)\b(?!\s*(?:ms|s|sec|m|min|h|hr))/i);
  if (headerNum) {
    const secs = Math.ceil(Number(headerNum[1]));
    if (Number.isFinite(secs) && secs > 0) return Math.min(secs, 86400);
  }

  // 2. HTTP-date style: "Retry-After: Wed, 21 Oct 2026 07:28:00 GMT"
  const headerDate = text.match(/retry[-_\s]?after\s*[:=]\s*([A-Za-z]{3},\s+\d{1,2}\s+[A-Za-z]{3}\s+\d{4}\s+\d{2}:\d{2}:\d{2}\s+GMT)/i);
  if (headerDate) {
    const targetMs = Date.parse(headerDate[1]);
    if (Number.isFinite(targetMs) && targetMs > nowMs) {
      return Math.min(Math.ceil((targetMs - nowMs) / 1000), 86400);
    }
  }

  // 3. Natural language: "retry in 30s", "try again in 2 minutes", "wait 45 seconds", "retry after 1.5 hours"
  const phrase = text.match(
    /(?:retry|try\s+again|wait|available|reset(?:s)?)\s+(?:in|after)\s+(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|sec(?:ond)?s?|m|min(?:ute)?s?|h|hr(?:s)?|hours?)\b/i
  );
  if (phrase) {
    const value = Number(phrase[1]);
    const unit = phrase[2].toLowerCase();
    if (!Number.isFinite(value) || value <= 0) return null;
    let seconds = value;
    if (unit.startsWith("ms") || unit.startsWith("milli")) {
      seconds = value / 1000;
    } else if (unit === "m" || unit.startsWith("min")) {
      seconds = value * 60;
    } else if (unit === "h" || unit.startsWith("hr") || unit.startsWith("hour")) {
      seconds = value * 3600;
    }
    return Math.min(Math.max(1, Math.ceil(seconds)), 86400);
  }

  return null;
}

function formatRemaining(ms) {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  if (totalSec < 60) {
    return `about ${totalSec}s left`;
  }
  const totalMin = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  if (totalMin < 60) {
    return remSec > 0 ? `about ${totalMin}m ${remSec}s left` : `about ${totalMin}m left`;
  }
  const hours = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  return remMin > 0 ? `about ${hours}h ${remMin}m left` : `about ${hours}h left`;
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}`;
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors
    }
    throw err;
  }
}

function readCheckpoint(checkpointPath, errorLogPath, maxLogBytes) {
  if (!fs.existsSync(checkpointPath)) {
    return null;
  }

  let raw;
  try {
    raw = fs.readFileSync(checkpointPath, "utf8");
  } catch (err) {
    logHookError(errorLogPath, `[WARN] Failed reading checkpoint: ${err.message}`, maxLogBytes);
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (!isPlainObject(parsed)) {
      throw new Error("checkpoint root is not an object");
    }
    return parsed;
  } catch (err) {
    const quarantinePath = `${checkpointPath}.corrupt-${Date.now()}`;
    try {
      fs.renameSync(checkpointPath, quarantinePath);
    } catch {
      // Best effort quarantine
    }
    logHookError(
      errorLogPath,
      `[WARN] Corrupt checkpoint quarantined to ${path.basename(quarantinePath)}: ${err.message}`,
      maxLogBytes
    );
    return null;
  }
}

function acquireLock(lockPath, errorLogPath, maxLogBytes) {
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  const deadline = Date.now() + LOCK_MAX_WAIT_MS;

  while (true) {
    try {
      const fd = fs.openSync(lockPath, "wx");
      try {
        fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, ts: Date.now() }), "utf8");
      } finally {
        fs.closeSync(fd);
      }
      return true;
    } catch (err) {
      if (err.code !== "EEXIST") {
        logHookError(errorLogPath, `[WARN] Lock acquire error: ${err.message}`, maxLogBytes);
        return false;
      }

      // Check for stale lock older than LOCK_STALE_MS
      try {
        const stat = fs.statSync(lockPath);
        if (Date.now() - stat.mtimeMs > LOCK_STALE_MS) {
          fs.unlinkSync(lockPath);
          logHookError(errorLogPath, "[WARN] Removed stale checkpoint lock", maxLogBytes);
          continue;
        }
      } catch {
        // Lock disappeared between open and stat; retry immediately
        continue;
      }

      if (Date.now() >= deadline) {
        logHookError(errorLogPath, "[WARN] Lock timeout; continuing fail-open", maxLogBytes);
        return false;
      }
      sleepSync(LOCK_RETRY_MS);
    }
  }
}

function releaseLock(lockPath) {
  try {
    fs.unlinkSync(lockPath);
  } catch {
    // Ignore if already removed
  }
}

function withFileLock(lockPath, errorLogPath, maxLogBytes, fn) {
  const acquired = acquireLock(lockPath, errorLogPath, maxLogBytes);
  try {
    return fn();
  } finally {
    if (acquired) {
      releaseLock(lockPath);
    }
  }
}

function getGitSnapshot(repoRoot) {
  const opts = {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: 1500,
    stdio: ["ignore", "pipe", "ignore"],
  };
  let gitBranch = "";
  let gitHead = "";
  let modifiedFiles = [];

  try {
    gitBranch = execSync("git rev-parse --abbrev-ref HEAD", opts).trim();
  } catch {
    // Not a git repo or git unavailable
  }

  try {
    gitHead = execSync("git rev-parse --short HEAD", opts).trim();
  } catch {
    // Ignore git errors
  }

  try {
    const status = execSync("git status --short", opts).trim();
    if (status) {
      modifiedFiles = status.split(/\r?\n/).slice(0, 30);
    }
  } catch {
    // Ignore git errors
  }

  return { gitBranch, gitHead, modifiedFiles };
}

function extractOptionalContext(payload) {
  const extra = {};

  if (payload.lastToolCall !== undefined && payload.lastToolCall !== null) {
    extra.lastToolCall = payload.lastToolCall;
  } else if (isPlainObject(payload.toolCall)) {
    extra.lastToolCall = payload.toolCall.name || payload.toolCall;
  }

  if (payload.currentStep !== undefined && payload.currentStep !== null) {
    extra.currentStep = payload.currentStep;
  } else if (typeof payload.stepIdx === "number") {
    extra.currentStep = payload.stepIdx;
  }

  return extra;
}

async function postJsonWithTimeout(url, body, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function sendDesktopNotification(title, message) {
  const safeTitle = title.replace(/["'`$\\]/g, "");
  const safeMsg = message.replace(/["'`$\\]/g, "").slice(0, 200);
  const spawnOpts = { detached: true, stdio: "ignore", windowsHide: true };

  if (process.platform === "linux") {
    const child = spawn("notify-send", [safeTitle, safeMsg], spawnOpts);
    child.unref();
  } else if (process.platform === "darwin") {
    const script = `display notification "${safeMsg}" with title "${safeTitle}"`;
    const child = spawn("osascript", ["-e", script], spawnOpts);
    child.unref();
  } else if (process.platform === "win32") {
    const ps = `[Console]::Beep(800,200); Write-Output '${safeTitle}: ${safeMsg}'`;
    const child = spawn("powershell.exe", ["-NoProfile", "-Command", ps], spawnOpts);
    child.unref();
  }
}

async function sendPauseNotification(config, checkpoint, errorLogPath) {
  if (!config.notify?.enabled) return;

  const timeoutMs = Math.min(config.notify.timeoutMs || 3000, 3000);
  const remaining = checkpoint.resumeAfter
    ? formatRemaining(Date.parse(checkpoint.resumeAfter) - Date.now())
    : "";
  const title = `Quota Guard Paused (${checkpoint.errorClass})`;
  const text = `[${title}] model=${checkpoint.modelName || "unknown"} ${remaining ? `(${remaining}) ` : ""}error=${checkpoint.error}`;

  const tasks = [];

  if (config.notify.webhookEnv) {
    const webhookUrl = process.env[config.notify.webhookEnv];
    if (webhookUrl) {
      tasks.push(postJsonWithTimeout(webhookUrl, { text, checkpoint }, timeoutMs));
    }
  }

  if (config.notify.telegramBotTokenEnv && config.notify.telegramChatIdEnv) {
    const token = process.env[config.notify.telegramBotTokenEnv];
    const chatId = process.env[config.notify.telegramChatIdEnv];
    if (token && chatId) {
      const tgUrl = `https://api.telegram.org/bot${token}/sendMessage`;
      tasks.push(postJsonWithTimeout(tgUrl, { chat_id: chatId, text }, timeoutMs));
    }
  }

  if (config.notify.desktop) {
    try {
      sendDesktopNotification(title, text);
    } catch (err) {
      logHookError(errorLogPath, `[WARN] Desktop notify failed: ${err.message}`, config.maxLogBytes);
    }
  }

  if (tasks.length > 0) {
    const results = await Promise.allSettled(tasks);
    for (const r of results) {
      if (r.status === "rejected") {
        logHookError(
          errorLogPath,
          `[WARN] Notification failed: ${r.reason?.message || r.reason}`,
          config.maxLogBytes
        );
      }
    }
  }
}

async function handleStop(payload, repoRoot, paths, config) {
  const reason = String(payload.terminationReason || "");
  const error = String(payload.error || "");
  const errorClass = classifyError(reason, error, config, paths.errorLogPath);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  let newlyPausedCheckpoint = null;

  withFileLock(paths.lockPath, paths.errorLogPath, config.maxLogBytes, () => {
    const prev = readCheckpoint(paths.checkpointPath, paths.errorLogPath, config.maxLogBytes);

    if (errorClass === "none") {
      // Reset transient error streak on a clean Stop (without clearing an active pause)
      if (prev && !prev.paused && (prev.consecutiveErrors || 0) > 0) {
        writeJsonAtomic(paths.checkpointPath, {
          ...prev,
          schemaVersion: 2,
          consecutiveErrors: 0,
          firstErrorAt: null,
          transientPauseCount: 0,
        });
      }
      return;
    }

    const rawModel = typeof payload.modelName === "string" ? payload.modelName.trim() : "";
    let missingModelWarned = Boolean(prev?.missingModelWarned);
    if (!rawModel && !missingModelWarned) {
      appendLogWithRotation(
        paths.progressPath,
        `[${nowIso}] [WARN] modelName missing`,
        config.maxLogBytes
      );
      missingModelWarned = true;
    }

    const windowMs = config.escalation.windowSeconds * 1000;
    const prevFirstMs = prev?.firstErrorAt ? Date.parse(prev.firstErrorAt) : NaN;
    const withinWindow = Number.isFinite(prevFirstMs) && nowMs - prevFirstMs <= windowMs;

    const consecutiveErrors = withinWindow ? (Number(prev?.consecutiveErrors) || 0) + 1 : 1;
    const firstErrorAt = withinWindow && prev?.firstErrorAt ? prev.firstErrorAt : nowIso;

    const shouldPause =
      errorClass === "hard_quota" || consecutiveErrors >= config.escalation.threshold;

    if (!shouldPause) {
      writeJsonAtomic(paths.checkpointPath, {
        ...(prev || {}),
        schemaVersion: 2,
        paused: Boolean(prev?.paused),
        errorClass,
        consecutiveErrors,
        firstErrorAt,
        lastErrorAt: nowIso,
        missingModelWarned,
      });
      return;
    }

    // Compute cooldown: explicit Retry-After takes precedence, else class default + backoff
    const parsedRetry = parseRetryAfterSeconds(error, nowMs);
    let cooldownSeconds;
    let transientPauseCount = Number(prev?.transientPauseCount) || 0;

    if (parsedRetry !== null) {
      cooldownSeconds = parsedRetry;
      if (errorClass !== "hard_quota") transientPauseCount += 1;
    } else if (errorClass === "hard_quota") {
      cooldownSeconds = config.cooldownSeconds.hard_quota;
    } else {
      const base = config.cooldownSeconds[errorClass] ?? 60;
      const exp = Math.min(transientPauseCount, 10);
      cooldownSeconds = Math.min(
        config.escalation.maxCooldownSeconds,
        Math.round(base * Math.pow(2, exp))
      );
      transientPauseCount += 1;
    }

    const resumeAfter = new Date(nowMs + cooldownSeconds * 1000).toISOString();
    const { gitBranch, gitHead, modifiedFiles } = getGitSnapshot(repoRoot);
    const shortError = (error || reason).replace(/\s+/g, " ").slice(0, 200);
    const lastUserInput = String(payload.lastUserInput || "").slice(0, 300);
    const optionalContext = extractOptionalContext(payload);

    const checkpoint = {
      schemaVersion: 2,
      paused: true,
      reason: "quota_or_rate_limit",
      errorClass,
      timestamp: nowIso,
      resumeAfter,
      consecutiveErrors,
      firstErrorAt,
      transientPauseCount,
      conversationId: String(payload.conversationId || ""),
      modelName: rawModel,
      terminationReason: reason,
      error: shortError,
      lastUserInput,
      gitBranch,
      gitHead,
      modifiedFiles,
      fallbackModels: config.fallbackModels,
      missingModelWarned,
      ...optionalContext,
    };

    const wasPaused = Boolean(prev?.paused);
    writeJsonAtomic(paths.checkpointPath, checkpoint);

    appendLogWithRotation(
      paths.progressPath,
      `[${nowIso}] [PAUSED: ${errorClass.toUpperCase()}] model=${rawModel || "unknown"} branch=${gitBranch || "n/a"} resumeAfter=${resumeAfter} error=${shortError}`,
      config.maxLogBytes
    );

    if (!wasPaused) {
      newlyPausedCheckpoint = checkpoint;
    }
  });

  if (newlyPausedCheckpoint) {
    await sendPauseNotification(config, newlyPausedCheckpoint, paths.errorLogPath);
  }

  // Always emit {} on Stop so the agent halts cleanly without retry loops
  emit({});
}

function handlePreInvocation(payload, paths, config) {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  let response = {};

  withFileLock(paths.lockPath, paths.errorLogPath, config.maxLogBytes, () => {
    const checkpoint = readCheckpoint(
      paths.checkpointPath,
      paths.errorLogPath,
      config.maxLogBytes
    );
    if (!checkpoint || !checkpoint.paused) {
      return;
    }

    const currentModel = typeof payload.modelName === "string" ? payload.modelName.trim() : "";
    const pausedModel = typeof checkpoint.modelName === "string" ? checkpoint.modelName.trim() : "";
    const lastUserInput = String(payload.lastUserInput || "");

    let missingModelWarned = Boolean(checkpoint.missingModelWarned);
    if ((!currentModel || !pausedModel) && !missingModelWarned) {
      appendLogWithRotation(
        paths.progressPath,
        `[${nowIso}] [WARN] modelName missing`,
        config.maxLogBytes
      );
      missingModelWarned = true;
    }

    // Unlock priority: 1) explicit resume command, 2) model switch, 3) cooldown expiry
    const userRequestedResume = isResumeCommand(lastUserInput, config.resumeCommands);
    const switchedModel =
      Boolean(currentModel) && Boolean(pausedModel) && currentModel !== pausedModel;
    const resumeAfterMs = checkpoint.resumeAfter ? Date.parse(checkpoint.resumeAfter) : NaN;
    const cooldownExpired = Number.isFinite(resumeAfterMs) && nowMs >= resumeAfterMs;

    let unlockVia = null;
    if (userRequestedResume) {
      unlockVia = "user-resume";
    } else if (switchedModel) {
      unlockVia = "model-switch";
    } else if (cooldownExpired) {
      unlockVia = "cooldown-expired";
    }

    if (unlockVia) {
      writeJsonAtomic(paths.checkpointPath, {
        ...checkpoint,
        schemaVersion: 2,
        paused: false,
        consecutiveErrors: 0,
        firstErrorAt: null,
        resumedAt: nowIso,
        resumedModel: currentModel || pausedModel,
        resumedVia: unlockVia,
        missingModelWarned,
      });

      appendLogWithRotation(
        paths.progressPath,
        `[${nowIso}] [RESUMED] model=${currentModel || pausedModel || "unknown"} via=${unlockVia}`,
        config.maxLogBytes
      );

      const filesNote =
        Array.isArray(checkpoint.modifiedFiles) && checkpoint.modifiedFiles.length > 0
          ? ` Modified files at pause: ${checkpoint.modifiedFiles.join(", ")}.`
          : "";

      response = {
        injectSteps: [
          {
            systemMessage: {
              systemMessage: `Resumed from quota pause via ${unlockVia} (${checkpoint.timestamp || "unknown"}, previous model: ${pausedModel || "unknown"}). Previous task: "${checkpoint.lastUserInput || "unknown"}".${filesNote}`,
            },
          },
        ],
      };
      return;
    }

    // Persist missingModelWarned flag if it flipped to true so we don't log twice
    if (missingModelWarned && !checkpoint.missingModelWarned) {
      writeJsonAtomic(paths.checkpointPath, { ...checkpoint, missingModelWarned });
    }

    const remainingText = Number.isFinite(resumeAfterMs)
      ? ` (${formatRemaining(resumeAfterMs - nowMs)})`
      : "";
    const fallbacks = Array.isArray(checkpoint.fallbackModels)
      ? checkpoint.fallbackModels.filter((m) => m && m !== pausedModel)
      : [];
    const fallbackNote =
      fallbacks.length > 0 ? ` Switch to: ${fallbacks.join(", ")}.` : " Switch models";
    const switchInstruction =
      fallbacks.length > 0
        ? `${fallbackNote} Or type "/resume" to continue.`
        : `${fallbackNote} or type "/resume" to continue.`;

    response = {
      injectSteps: [
        {
          errorMessage: {
            userMessage: `Quota Guard: Paused because '${pausedModel || "current model"}' hit ${checkpoint.errorClass || "a quota/rate-limit error"}${remainingText}.${switchInstruction} Checkpoint saved at .ai/checkpoint.json.`,
          },
        },
      ],
      terminationBehavior: "terminate",
    };
  });

  emit(response);
}

async function main() {
  let errorLogPath = path.join(path.resolve(__dirname, "..", ".."), ".ai", "hook-errors.log");
  let maxLogBytes = DEFAULT_CONFIG.maxLogBytes;

  try {
    const raw = readStdin();
    if (!raw) {
      emit({});
      return;
    }

    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      emit({});
      return;
    }

    if (!isPlainObject(payload) || typeof payload.hookEventName !== "string") {
      emit({});
      return;
    }

    const repoRoot = resolveRepoRoot(payload);
    const aiDir = path.join(repoRoot, ".ai");
    const paths = {
      checkpointPath: path.join(aiDir, "checkpoint.json"),
      lockPath: path.join(aiDir, "checkpoint.lock"),
      progressPath: path.join(aiDir, "progress.log"),
      errorLogPath: path.join(aiDir, "hook-errors.log"),
    };
    errorLogPath = paths.errorLogPath;

    const config = loadConfig(repoRoot, paths.errorLogPath);
    maxLogBytes = config.maxLogBytes;

    if (payload.hookEventName === "Stop") {
      await handleStop(payload, repoRoot, paths, config);
      return;
    }

    if (payload.hookEventName === "PreInvocation") {
      handlePreInvocation(payload, paths, config);
      return;
    }

    emit({});
  } catch (err) {
    logHookError(
      errorLogPath,
      `[ERROR] Unhandled hook exception: ${err?.stack || err?.message || err}`,
      maxLogBytes
    );
    emit({});
    process.exitCode = 0;
  }
}

await main();
