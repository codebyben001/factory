import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseYaml, stringifyYaml } from "./yaml.mjs";

export const factoryRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

export function defaultConfig() {
  return {
    name: "factory",
    proof: {
      review: true,
      eval: true,
      typecheck: true,
      prProof: true,
    },
    eval: {
      fixtures: "fixtures/eval.json",
    },
    staging: {
      status: "unavailable",
      kind: "none",
      target: "",
      deploy: "",
    },
    production: {
      policy: "human-after-staging",
      autoDeploy: false,
    },
  };
}

export function configPath(cwd) {
  return join(cwd, "factory.yaml");
}

export function loadConfig(cwd) {
  const path = configPath(cwd);
  if (!existsSync(path)) return defaultConfig();
  return merge(defaultConfig(), parseYaml(readFileSync(path, "utf8")));
}

export function saveConfig(cwd, config) {
  const next = {
    ...config,
    production: {
      ...(config.production ?? {}),
      policy: "human-after-staging",
      autoDeploy: false,
    },
  };
  writeFileSync(configPath(cwd), stringifyYaml(next));
  return next;
}

export function ensureOutDir(cwd) {
  const dir = join(cwd, ".factory");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function writeJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function merge(base, extra) {
  const out = { ...base };
  for (const [key, value] of Object.entries(extra ?? {})) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      typeof base[key] === "object"
    ) {
      out[key] = merge(base[key], value);
    } else {
      out[key] = value;
    }
  }
  return out;
}
