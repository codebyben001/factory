export function parseYaml(text) {
  const root = {};
  const stack = [{ indent: -1, value: root }];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const indent = raw.match(/^ */)[0].length;
    const line = raw.trim();
    const split = line.indexOf(":");
    if (split === -1) continue;
    const key = line.slice(0, split).trim();
    const rest = line.slice(split + 1).trim();
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].value;
    if (!rest) {
      parent[key] = {};
      stack.push({ indent, value: parent[key] });
      continue;
    }
    parent[key] = parseScalar(rest);
  }
  return root;
}

function parseScalar(value) {
  if (value === "true") return true;
  if (value === "false") return false;
  if (value === "null" || value === "~") return null;
  if (/^-?\d+$/.test(value)) return Number(value);
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

export function stringifyYaml(value, indent = 0) {
  const pad = "  ".repeat(indent);
  const lines = [];
  for (const [key, item] of Object.entries(value)) {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      lines.push(`${pad}${key}:`);
      lines.push(stringifyYaml(item, indent + 1).trimEnd());
    } else {
      lines.push(`${pad}${key}: ${formatScalar(item)}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

function formatScalar(value) {
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  if (value == null) return "null";
  const text = String(value);
  if (text === "" || /[:#{}[\],&*?]|^\s|\s$/.test(text)) return JSON.stringify(text);
  return text;
}
