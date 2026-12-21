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
    status: config.staging?.status === "created" ? "created" : "found",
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
  ];
  if (
    existsSync(join(cwd, "wrangler.jsonc")) ||
    existsSync(join(cwd, "wrangler.json")) ||
    existsSync(join(cwd, "catalog/wrangler.jsonc"))
  ) {
    lines.push(
      "This repo looks like a Cloudflare Worker. Turn on preview URLs or name a staging Worker, then set CLOUDFLARE_API_TOKEN yourself.",
    );
  }
  const pkg = readJson(join(cwd, "package.json"));
  if (pkg?.scripts) {
    lines.push("Add a staging or preview script, or set staging.target in factory.yaml.");
  } else {
    lines.push("Add factory.yaml with staging.target pointing at a non-production host.");
  }
  lines.push(
    "If staging still cannot be created, the proof path still runs. Production still waits for a person.",
  );
  return lines.join("\n");
}

export function applyCreatedStaging(config, url) {
  if (!url) return config;
  if (looksLikeProduction(url)) {
    throw new Error("Production cannot be used as staging.");
  }
  config.staging.status = "created";
  config.staging.kind = "configured";
  config.staging.target = url;
  return config;
}

export function deployStaging(cwd, detection, config) {
  if (detection.status !== "found" && detection.status !== "created") {
    return {
      ran: false,
      ok: true,
      detail: "Staging is unavailable. Staging deploy was skipped.",
    };
  }

  if (detection.kind === "workers-preview") {
    return {
      ran: false,
      ok: true,
      detail:
        "Staging is the Worker preview. Factory does not run wrangler deploy, because that can publish production. Open the preview from the pull request after CI.",
    };
  }

  const command = stagingCommand(detection, config);
  if (!command) {
    return {
      ran: false,
      ok: true,
      detail: "Staging was found, but no staging deploy command is authorized yet.",
    };
  }
  if (looksLikeProduction(command) || productionHints.some((pattern) => pattern.test(command))) {
    return {
      ran: false,
      ok: false,
      detail: "Refused a command that looks like production.",
    };
  }
  if (!hasAuthorizedSecrets()) {
    return {
      ran: false,
      ok: true,
      detail:
        "Staging deploy needs secrets you authorize. None were provided. Production was not used.",
    };
  }
  const result = runCommand(command, cwd);
  return {
    ran: true,
    ok: result.ok,
    detail: result.ok ? `Staging deploy ran: ${command}` : `Staging deploy failed: ${command}`,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

export function retestStaging(cwd, detection, deploy) {
  if (detection.status !== "found" && detection.status !== "created") {
    return { ran: false, ok: true, detail: "Staging retest skipped." };
  }
  const url = process.env.FACTORY_STAGING_URL || (isUrl(detection.target) ? detection.target : "");
  if (url) {
    if (looksLikeProduction(url)) {
      return { ran: false, ok: false, detail: "Refused to retest production as staging." };
    }
    const result = runCommand(`curl -fsSIL ${JSON.stringify(url)}`, cwd);
    return {
      ran: true,
      ok: result.ok,
      detail: result.ok ? `Staging retest opened ${url}` : `Staging retest failed for ${url}`,
    };
  }
  if (deploy.ran && deploy.ok) {
    return {
      ran: true,
      ok: true,
      detail: "Staging deploy finished. No staging URL was set for a fetch retest.",
    };
  }
  return {
    ran: false,
    ok: true,
    detail: "Staging retest waits for a staging URL. Production was not fetched as a stand-in.",
  };
}

function stagingCommand(detection, config) {
  if (config.staging?.deploy) return String(config.staging.deploy);
  if (detection.kind === "script") {
    const name = detection.target;
    if (name.includes(" ")) return name;
    return `npm run ${name}`;
  }
  return "";
}

function hasAuthorizedSecrets() {
  return Boolean(
    process.env.FACTORY_STAGING_TOKEN ||
    process.env.CLOUDFLARE_API_TOKEN ||
    process.env.FACTORY_ALLOW_STAGING_DEPLOY === "1",
  );
}

function looksLikeProduction(value) {
  return /production/i.test(value) || /https:\/\/codebyben\.dev\/?$/.test(value);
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
