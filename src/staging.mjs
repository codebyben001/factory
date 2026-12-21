import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { git, runCommand } from "./run.mjs";

const productionHints = [/\bwrangler\s+deploy\b/, /\bproduction\b/i, /codebyben\.dev/];

export function detectStaging(cwd, config) {
  const found = [];
  if (config.staging?.target) {
    found.push({
      kind: "configured",
      target: String(config.staging.target),
    });
  }
  if (config.staging?.deploy) {
    found.push({ kind: "script", target: String(config.staging.deploy) });
  }

  const pkg = readJson(join(cwd, "package.json"));
  const scripts = pkg?.scripts ?? {};
  for (const [name, command] of Object.entries(scripts)) {
    if (!/staging|preview/.test(name) || /prod/.test(name)) continue;
    if (/\bwrangler\s+dev\b/.test(String(command))) continue;
    found.push({ kind: "script", target: name });
  }

  for (const file of [
    "wrangler.jsonc",
    "wrangler.json",
    "wrangler.toml",
    "catalog/wrangler.jsonc",
  ]) {
    const path = join(cwd, file);
    if (!existsSync(path)) continue;
    const text = readFileSync(path, "utf8");
    if (/"preview_urls"\s*:\s*true/.test(text) || /preview_urls\s*=\s*true/.test(text)) {
      found.push({ kind: "workers-preview", target: file });
    }
  }

  const workflowDir = join(cwd, ".github/workflows");
  if (existsSync(workflowDir)) {
    const listing = git(cwd, ["ls-files", ".github/workflows"]);
    for (const file of listing.stdout.split("\n").filter(Boolean)) {
      const text = readFileSync(join(cwd, file), "utf8");
      if (/environment:\s*staging/.test(text) || /name:\s*staging/.test(text)) {
        found.push({ kind: "github-environment", target: file });
      }
    }
  }

  const unique = [];
  const seen = new Set();
  for (const item of found) {
    const key = `${item.kind}:${item.target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  if (unique.length === 0) {
    return {
      status: "unavailable",
      kind: "none",
      target: "",
      matches: [],
      help: setupHelp(cwd),
    };
  }

  const preferred =
    unique.find((item) => item.kind === "configured") ||
    unique.find((item) => item.kind === "workers-preview") ||
    unique.find((item) => item.kind === "script") ||
    unique[0];
  const wranglerTarget = /wrangler\.(jsonc?|toml)$/.test(preferred.target);
  return {
    status: "detected",
    kind: wranglerTarget ? "workers-preview" : preferred.kind,
    target: preferred.target,
    matches: unique,
    help: "",
  };
}

export function setupHelp(cwd) {
  const lines = [
    "No staging target was found.",
    "Authorize your own secrets. Factory does not invent credentials.",
    "Do not use production as staging.",
    "Staging runs only through factory stage after a successful proof, with --authorize, a non-production target, and an approved deploy command.",
  ];
  if (
    existsSync(join(cwd, "wrangler.jsonc")) ||
    existsSync(join(cwd, "wrangler.json")) ||
    existsSync(join(cwd, "catalog/wrangler.jsonc"))
  ) {
    lines.push(
      "This repo looks like a Cloudflare Worker. Preview settings are a detection hint only. They are not consent to deploy.",
    );
  }
  const pkg = readJson(join(cwd, "package.json"));
  if (pkg?.scripts) {
    lines.push("Name the staging URL and deploy command yourself. Script names are not authorization.");
  } else {
    lines.push("Pass --staging-url and --staging-deploy, or set them in factory.yaml, then authorize stage.");
  }
  lines.push(
    "If staging still cannot be created, the proof path still runs. Production still waits for a person.",
  );
  return lines.join("\n");
}

export function validateStageRequest(config, options = {}) {
  const target = String(options.stagingUrl || config.staging?.target || "").trim();
  const deploy = String(options.stagingDeploy || config.staging?.deploy || "").trim();
  const detectedTargets = uniqueTargets(options.matches ?? []);

  if (!options.authorize) {
    return refuse("Staging requires explicit --authorize for that target. Ambient secrets are not consent.");
  }
  if (!target) {
    if (detectedTargets.length > 1) {
      return refuse("Staging target is ambiguous. Name one non-production URL.");
    }
    return refuse("Staging requires an approved non-production target.");
  }
  if (looksLikeProduction(target) || productionHints.some((pattern) => pattern.test(target))) {
    return refuse("Production cannot be used as staging.");
  }
  if (!isUrl(target)) {
    return refuse("Staging target must be a non-production URL.");
  }
  if (!deploy) {
    return refuse("Staging requires an approved deploy command. Script names and preview settings are not a command.");
  }
  if (looksLikeProduction(deploy) || productionHints.some((pattern) => pattern.test(deploy))) {
    return refuse("Refused a command that looks like production.");
  }
  return { ok: true, target, deploy, error: "" };
}

export function skippedStaging(detailDeploy, detailRetest) {
  return {
    deploy: {
      ran: false,
      ok: true,
      detail: detailDeploy,
    },
    retest: {
      ran: false,
      ok: true,
      detail: detailRetest,
    },
  };
}

export function blockedStaging(detail) {
  return {
    deploy: {
      ran: false,
      ok: false,
      detail,
    },
    retest: {
      ran: false,
      ok: false,
      detail: "Staging retest did not run.",
    },
  };
}

export function deployStaging(cwd, command) {
  const result = runCommand(command, cwd);
  return {
    ran: true,
    ok: result.ok,
    detail: result.ok ? `Staging deploy ran: ${command}` : `Staging deploy failed: ${command}`,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

export function retestStaging(cwd, target) {
  if (!target || !isUrl(target)) {
    return {
      ran: false,
      ok: false,
      detail: "No staging URL was set. No verified fetch ran.",
    };
  }
  if (looksLikeProduction(target)) {
    return { ran: false, ok: false, detail: "Refused to retest production as staging." };
  }
  const result = runCommand(`curl -fsSIL ${JSON.stringify(target)}`, cwd);
  return {
    ran: true,
    ok: result.ok,
    detail: result.ok ? `Staging retest opened ${target}` : `Staging retest failed for ${target}`,
  };
}

export function looksLikeProduction(value) {
  return /production/i.test(value) || /https:\/\/codebyben\.dev\/?$/.test(value);
}

function refuse(error) {
  return { ok: false, target: "", deploy: "", error };
}

function uniqueTargets(matches) {
  return [...new Set(matches.map((item) => item.target).filter(Boolean))];
}

function isUrl(value) {
  return /^https?:\/\//.test(value);
}

function readJson(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}
