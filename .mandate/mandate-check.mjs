#!/usr/bin/env bun
// @bun
// mandate-check-version: 0.2.0

// scripts/mandate-check.ts
import { resolve, join as join5 } from "path";
import { existsSync as existsSync4, statSync as statSync5, readFileSync as readFileSync5 } from "fs";

// scripts/lib/version.ts
var EMBEDDED_VERSION = "0.2.0";

// scripts/lib/common.ts
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";
var RULES = {
  S1: "\xA72, \xA73",
  S2: "\xA72",
  S3: "\xA72, \xA711",
  S4: "\xA72, \xA711",
  S5: "\xA711",
  S6: "\xA73",
  S7: "\xA73",
  S8: "\xA73",
  S9: "\xA710, \xA711",
  B1: "\xA72, \xA77",
  B2: "\xA75",
  B3: "\xA76",
  B4: "\xA75",
  B5: "\xA72, \xA75",
  B6: "\xA77, \xA78",
  B7: "\xA75",
  H1: "\xA711",
  H2: "\xA711",
  H3: "\xA711",
  E1: "\xA75",
  E2: "\xA75",
  E3: "\xA75",
  E4: "\xA75",
  E5: "\xA75",
  E6: "\xA75, \xA711",
  ST1: "\xA76, \xA711",
  ST2: "\xA76, \xA711",
  ST3: "\xA76, \xA711",
  ST4: "\xA76, \xA711",
  ST5: "\xA76, \xA711",
  ST6: "\xA76, \xA711",
  ST7: "\xA711",
  O1: "\xA76, \xA711",
  O2: "\xA76, \xA711",
  O3: "\xA77, \xA711",
  K1: "\xA78, \xA711",
  K2: "\xA78, \xA711",
  K3: "\xA78, \xA711",
  K4: "\xA78, \xA711",
  K5: "\xA78, \xA711",
  H4: "\xA711",
  H5: "\xA711",
  H6: "\xA711",
  H7: "\xA711",
  H8: "\xA711",
  H9: "\xA711",
  H10: "\xA711",
  M1: "\xA712",
  B8: "\xA72",
  B9: "\xA72",
  A1: "\xA710, \xA711",
  A2: "\xA710, \xA711",
  A3: "\xA710, \xA711",
  A4: "\xA710, \xA711"
};
var LAYERS = ["state", "knowledge", "records"];
var STATUSES = ["living", "frozen", "record", "archived"];
var PROFILES = ["minimal", "standard", "full"];

class Project {
  root;
  findings;
  trackedSet;
  constructor(root, findings = []) {
    this.root = root;
    this.findings = findings;
  }
  tracked() {
    if (this.trackedSet !== undefined)
      return this.trackedSet;
    let set = null;
    if (existsSync(join(this.root, ".git"))) {
      try {
        const r = Bun.spawnSync(["git", "-C", this.root, "ls-files", "-z"]);
        const list = r.exitCode === 0 ? r.stdout.toString().split("\x00").filter(Boolean) : [];
        if (list.length)
          set = new Set(list);
      } catch {}
    }
    return this.trackedSet = set;
  }
  visible(rel) {
    const t = this.tracked();
    return !t || t.has(rel.replace(/^\.\//, ""));
  }
  seen(rel) {
    return this.exists(rel) && this.visible(rel);
  }
  path(rel) {
    return join(this.root, rel);
  }
  exists(rel) {
    return existsSync(this.path(rel));
  }
  present(rel) {
    try {
      lstatSync(this.path(rel));
      return true;
    } catch {
      return false;
    }
  }
  dangling(rel) {
    return this.present(rel) && !this.exists(rel);
  }
  read(rel) {
    return regular(this.path(rel)) ? readFileSync(this.path(rel), "utf8") : "";
  }
  lines(rel) {
    return countLines(this.read(rel));
  }
  add(file, line, rule, level, msg) {
    this.findings.push({ file, line, rule, level, msg });
  }
  walk(rel, skip = new Set) {
    const abs = this.path(rel);
    if (!existsSync(abs) || !statSync(abs).isDirectory())
      return [];
    return readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
      const p = join(rel, e.name);
      if (e.isDirectory())
        return e.name.startsWith(".") && e.name !== ".claude" || skip.has(e.name) ? [] : this.walk(p, skip);
      return this.visible(p) ? [p] : [];
    });
  }
}
var inert = (rel) => /^docs\/(_archive|records)\//.test(rel);
function regular(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}
function countLines(text) {
  if (text === "")
    return 0;
  const n = text.split(`
`).length;
  return text.endsWith(`
`) ? n - 1 : n;
}
function parseHeader(text) {
  const lines = text.split(`
`);
  for (let i = 0;i < Math.min(lines.length, 12); i++) {
    const m = lines[i].match(/^<!--\s*((?:layer|mandate):.*?)\s*-->/);
    if (!m)
      continue;
    const fields = {};
    for (const part of m[1].split("\xB7")) {
      const kv = part.trim().match(/^([a-z]+):\s*(.*)$/i);
      if (kv)
        fields[kv[1].toLowerCase()] = kv[2].trim();
    }
    return { fields, line: i + 1 };
  }
  return null;
}
function readDeclaration(p) {
  const docsText = p.read("docs/README.md");
  const kv = parseDeclLine(docsText);
  const f = parseHeader(p.read("AGENTS.md"))?.fields ?? {};
  const agentsProfile = f.profile?.toLowerCase();
  const docsProfile = kv?.profile;
  const flag = (a) => a === "yes" || a === "no" ? a : undefined;
  const lc = (a) => a?.toLowerCase();
  return {
    profile: docsProfile ?? agentsProfile,
    version: kv?.version ?? f.mandate,
    source: kv ? "docs/README.md" : "AGENTS.md",
    ui: flag(kv?.ui ?? lc(f.ui)),
    db: flag(kv?.db ?? lc(f.db)),
    agentsProfile,
    docsProfile,
    docsUi: flag(kv?.ui),
    docsDb: flag(kv?.db),
    agentsUi: flag(lc(f.ui)),
    agentsDb: flag(lc(f.db)),
    docsMalformed: !kv && docsText !== ""
  };
}
function parseDeclLine(text) {
  for (const line of text.split(`
`)) {
    if (!/^\s*harness:\s*mandate\s/i.test(line))
      continue;
    const kv = {};
    for (const part of line.split(/[\u00B7|,]/)) {
      const m = part.trim().match(/^([a-z]+):\s*(.*)$/i);
      if (m)
        kv[m[1].toLowerCase()] = m[2].trim();
    }
    const version = kv.harness?.match(/^mandate\s+(\S+)/i)?.[1];
    if (!version || !kv.profile)
      return null;
    return { version, profile: kv.profile.toLowerCase().split(/\s/)[0], ui: kv.ui?.toLowerCase(), db: kv.db?.toLowerCase() };
  }
  return null;
}

// scripts/lib/structure.ts
import { readFileSync as readFileSync2, existsSync as existsSync2, readdirSync as readdirSync2, statSync as statSync2 } from "fs";
import { join as join2 } from "path";

// scripts/lib/declared.ts
var stripComments = (s) => s.replace(/<!--.*?-->/g, "");
var splitTop = (s) => {
  const out = [];
  let d = 0, cur = "";
  for (const c of s) {
    if (c === "(")
      d++;
    if (c === ")")
      d--;
    if (c === "," && d <= 0) {
      out.push(cur);
      cur = "";
    } else
      cur += c;
  }
  return [...out, cur];
};
var entries = (p, key) => p.read("docs/workflow.md").split(`
`).flatMap((l) => {
  const m = stripComments(l).match(new RegExp(`^\\s*(?:[-*]\\s+)?${key}:\\s*(.*)$`, "i"));
  return m ? splitTop(m[1].trim().replace(/^\[(.*)\]$/, "$1")).map((s) => s.trim()).filter((s) => s && !/[<>]/.test(s)) : [];
});
var globRe = (g) => {
  const body = g.replace(/^\.\//, "").replace(/\/\*\*$/, "/\x01").replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\/?/g, "\x00").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]").replace(/\0/g, "(?:.*/)?").replace(/\u0001/g, ".+");
  return new RegExp("^" + body + "$");
};
function pinnedRecords(p) {
  return entries(p, "pinned-records").map(globRe);
}
function exampleDirs(p) {
  return entries(p, "examples").map((d) => d.replace(/^\.\//, "").replace(/\/+$/, ""));
}
var inExample = (dirs, rel) => dirs.some((d) => rel.startsWith(d + "/"));
function declaredGenerated(p) {
  return entries(p, "generated").flatMap((e) => {
    const m = e.match(/^(\S+?)(?:\s*\(\s*source:\s*([^)]+?)\s*\))?$/);
    return m ? [{ file: m[1].replace(/^\.\//, ""), source: m[2]?.replace(/^\.\//, "") }] : [];
  });
}
function listedPinned(p, rel) {
  let on = false;
  for (const l of p.read("docs/README.md").split(`
`)) {
    if (/^#{1,6}\s/.test(l))
      on = /frozen and pinned/i.test(l);
    else if (on && (l.includes(rel) || (l.match(/[^\s`'"()|,\[\]]*\*[^\s`'"()|,\[\]]*/g) ?? []).some((g) => globRe(g.replace(/[.;:]+$/, "")).test(rel))))
      return true;
  }
  return false;
}

// scripts/lib/mdfiles.ts
import { closeSync, openSync, readSync } from "fs";
var SKIP = new Set(["node_modules", "dist", "fixtures"]);
var BINARY = /\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|mp4|mov)$/i;
var TEXT = /\.(md|markdown|mdx|txt|text|rst|adoc|csv|tsv|json|jsonc|json5|ya?ml|toml|ini|cfg|conf|env|xml|html?|css|scss|sass|less|svg|sql|graphql|prisma|ts|tsx|mts|cts|js|jsx|mjs|cjs|vue|svelte|astro|sh|bash|zsh|fish|ps1|py|rb|go|rs|java|kt|kts|swift|m|mm|c|h|cc|cpp|hpp|cs|php|pl|lua|dart|ex|exs|erl|hs|scala|clj|r|gradle|properties|lock|log|patch|diff|tf|hcl|dockerfile|gitignore|gitattributes|editorconfig)$/i;
function repoFiles(p, kind = "hygiene") {
  if (kind === "text") {
    const t = p.tracked();
    const list = t ? [...t] : p.walk(".", new Set(["node_modules", "dist"])).map((f) => f.replace(/^\.\//, ""));
    return list.filter((f) => TEXT.test(f) ? readable(p, f) : textual(p, f));
  }
  if (p.exists(".git")) {
    const r = Bun.spawnSync(["git", "-C", p.root, "ls-files", "-z", "--", "*.md", ".github/**", ".claude/**"]);
    const list = r.exitCode === 0 ? r.stdout.toString().split("\x00").filter(Boolean) : [];
    if (list.length)
      return list.filter((f) => p.exists(f) && !f.startsWith("scripts/fixtures/")).filter((f) => !BINARY.test(f));
  }
  const root = p.walk(".", SKIP).map((f) => f.replace(/^\.\//, ""));
  const dotted = [".github", ".claude"].flatMap((d) => p.walk(d, SKIP));
  return [...new Set([...root.filter((f) => f.endsWith(".md")), ...dotted])].filter((f) => !BINARY.test(f));
}
function head(p, rel) {
  let fd;
  try {
    fd = openSync(p.path(rel), "r");
    const buf = Buffer.alloc(8000);
    return buf.subarray(0, readSync(fd, buf, 0, 8000, 0));
  } catch {
    return null;
  } finally {
    if (fd !== undefined)
      closeSync(fd);
  }
}
var readable = (p, rel) => head(p, rel) !== null;
function textual(p, rel) {
  const b = head(p, rel);
  return b !== null && !b.includes(0);
}

// scripts/lib/gen-common.ts
function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m)
    return { fm: {}, body: text };
  const fm = {};
  for (const l of m[1].split(`
`)) {
    const kv = l.match(/^([A-Za-z-]+):\s*(.*)$/);
    if (kv)
      fm[kv[1].toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { fm, body: m[2] };
}

// scripts/lib/decision-index.ts
function decisionRows(files) {
  return files.filter((f) => /^\d+-.*\.md$/.test(f.name)).map((f) => {
    const { fm, body } = frontmatter(f.text);
    const title = body.match(/^# (.+)$/m)?.[1].trim() ?? f.name.replace(/\.md$/, "");
    return { no: f.name.match(/^\d+/)[0], title, status: fm.status ?? "unknown", date: fm.date ?? "" };
  }).sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no));
}

// scripts/lib/generated.ts
var GENERATED = ["docs/architecture/schema.md", "docs/architecture/code-map.md"];
var SOURCES = ["drizzle/**", "supabase/migrations/**", "prisma/schema.prisma", "migrations/**"];
function generated(p) {
  const run = (...a) => {
    const r = Bun.spawnSync(["git", "-C", p.root, ...a]);
    return r.exitCode === 0 ? r.stdout.toString().trim() : "";
  };
  const docs = [...GENERATED.map((file) => ({ file, source: undefined })), ...declaredGenerated(p).filter((d) => !GENERATED.includes(d.file))];
  for (const { file: rel, source } of docs.filter((d) => p.exists(d.file))) {
    const h = parseHeader(p.read(rel));
    const gen = h?.fields.generated?.match(/@\s*([0-9a-f]{7,40})\b/i);
    if (!h?.fields.generated || !gen) {
      p.add(rel, h?.line ?? 1, "K4", "FAIL", "generated document has no `generated: <source> @ <commit>` header");
      continue;
    }
    if (!p.exists(".git"))
      continue;
    const since = run("log", "-1", "--format=%ct", gen[1]);
    if (source) {
      const last = run("log", "-1", "--format=%ct", "--", source);
      if (since && last && Number(last) > Number(since))
        p.add(rel, h.line, "K4", "FAIL", `stale generated document: its source ${source} was committed after the header commit; regenerate it`);
      continue;
    }
    if (GENERATED.includes(rel)) {
      const newest = run("log", "-1", "--format=%ct", "--", ...SOURCES.map((s) => `:(glob)${s}`));
      if (since && newest && Number(newest) > Number(since))
        p.add(rel, h.line, "K4", "WARN", "stale generated document: migrations or schema files changed after its header commit; regenerate it");
    }
  }
}

// scripts/lib/technical.ts
var STATUSES2 = ["proposed", "accepted", "rejected", "deprecated", "superseded"];
var ISO = /^\d{4}-\d\d-\d\d$/;
var EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
var NAME_PAIR = /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/;
var RUNBOOK_SECTIONS = [
  ["When to use", /^when to use/i],
  ["Preconditions", /^preconditions/i],
  ["Steps", /^steps/i],
  ["Verification", /^verification/i],
  ["Rollback", /^rollback/i],
  ["Last run", /^last run/i]
];
var today = () => process.env.MANDATE_GEN_DATE ?? new Date().toISOString().slice(0, 10);
var days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
function ownerNames(p) {
  const m = p.read("docs/workflow.md").match(/owner-names:\s*\[([^\]]*)\]/i);
  return (m?.[1] ?? "").split(",").map((s) => s.trim()).filter((s) => s && !/[<>]/.test(s));
}
function publicEmails(p) {
  const m = p.read("docs/workflow.md").match(/public-emails:\s*\[([^\]]*)\]/i);
  return new Set((m?.[1] ?? "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => s && !/[<>]/.test(s)));
}
var phoneKey = (s) => s.replace(/[\s-]/g, "");
function publicPhones(p) {
  const m = p.read("docs/workflow.md").match(/public-phones:\s*\[([^\]]*)\]/i);
  return new Set((m?.[1] ?? "").split(",").map((s) => s.trim()).filter((s) => s && !/[<>]/.test(s)).map(phoneKey));
}
var wordRe = (names) => new RegExp(`(?<![\\w])(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\w])`, "i");
function technical(p) {
  const dir = p.walk("docs/decisions").filter((f) => /\/\d+-[^/]*\.md$/.test(f));
  const names = ownerNames(p);
  for (const rel of dir) {
    const text = p.read(rel);
    if (!/^---\n[\s\S]*?\n---(\n|$)/.test(text)) {
      p.add(rel, 1, "K1", "FAIL", "no YAML frontmatter between `---` lines at the top of the file");
      continue;
    }
    const { fm } = frontmatter(text);
    if (!STATUSES2.includes(fm.status))
      p.add(rel, 2, "K1", "FAIL", `status must be one of ${STATUSES2.join(", ")} (got "${fm.status ?? ""}")`);
    if (!ISO.test(fm.date ?? "") || Number.isNaN(Date.parse(fm.date)))
      p.add(rel, 2, "K1", "FAIL", `date must be ISO YYYY-MM-DD (got "${fm.date ?? ""}")`);
    const dm = fm["decision-makers"];
    if (!dm)
      p.add(rel, 2, "K1", "FAIL", "decision-makers missing; use roles, e.g. `the owner (ruled by owner)`");
    else if (EMAIL.test(dm))
      p.add(rel, 2, "K1", "FAIL", "decision-makers contains an e-mail address; roles only");
    else if (names.length && wordRe(names).test(dm))
      p.add(rel, 2, "K1", "FAIL", "decision-makers contains a declared owner name; roles only");
    else if (NAME_PAIR.test(dm))
      p.add(rel, 2, "K1", "WARN", `decision-makers "${dm}" looks like a person's name; roles only`);
    if (fm.status === "proposed" && ISO.test(fm.date ?? "") && days(fm.date, today()) > 30) {
      const age = `proposed since ${fm.date} (${days(fm.date, today())} days)`;
      const wait = fm["waits-on"];
      if (wait) {
        if (/^the owner\b/i.test(wait))
          p.add(rel, 2, "K2", "WARN", `${age}, waiting on ${wait}` + "; the work it blocks waits for the ruling (`.mandate/RULES.md`, section 4)");
        else
          p.add(rel, 2, "K2", "WARN", `${age}, waiting on ${wait}; accept, reject or deprecate when it lands`);
      } else
        p.add(rel, 2, "K2", "FAIL", `${age}; accept, reject or deprecate within 30 days, or declare \`waits-on: <what>\` (a brief to the owner: \`waits-on: the owner (OQ-NN)\`)`);
    }
  }
  decisionIndex(p, dir);
  generated(p);
  for (const rel of p.walk("docs/runbooks").filter((f) => f.endsWith(".md"))) {
    const heads = p.read(rel).split(`
`).filter((l) => /^##\s/.test(l)).map((l) => l.replace(/^##\s+/, ""));
    const missing = RUNBOOK_SECTIONS.filter(([, re]) => !heads.some((h) => re.test(h))).map(([n]) => n);
    if (missing.length)
      p.add(rel, 1, "K5", "FAIL", `runbook is missing section(s): ${missing.join(", ")}`);
  }
}
function decisionIndex(p, files) {
  const lines = p.read("docs/README.md").split(`
`);
  const at = lines.findIndex((l) => l.trim() === "<!-- gen-decision-index -->");
  if (!p.exists("docs/README.md") || at < 0 && !files.length)
    return;
  if (at < 0) {
    p.add("docs/README.md", 1, "K3", "FAIL", "decisions exist but docs/README.md has no `<!-- gen-decision-index -->` block");
    return;
  }
  const rows = (rest) => {
    const out = [];
    for (const l of rest) {
      if (/^#{1,6}\s/.test(l))
        break;
      const c = l.match(/^\|\s*(\d+)\s*\|.*\|\s*([^|]*?)\s*\|\s*[^|]*\|\s*$/);
      if (c)
        out.push(`${c[1]} ${c[2]}`);
    }
    return out;
  };
  const want = decisionRows(files.map((f) => ({ name: f.split("/").pop(), text: p.read(f) }))).map((r) => `${r.no} ${r.status}`);
  const have = rows(lines.slice(at + 1));
  if (want.join(`
`) !== have.join(`
`))
    p.add("docs/README.md", at + 1, "K3", "FAIL", `decision index does not match docs/decisions/ (expected ${want.length} row(s) [${want.join("; ")}], found ${have.length} [${have.join("; ")}]); run gen-decision-index`);
}

// scripts/lib/archive.ts
var clean = (c) => c.trim().replace(/^`|`$/g, "").replace(/^\.\//, "");
function archiveIndex(p) {
  const idx = "docs/_archive/index.md";
  const files = p.walk("docs/_archive").filter((f) => f !== idx);
  if (!files.length && !p.exists(idx))
    return;
  const rows = p.read(idx).split(`
`).map((t, i) => ({ cells: t.split("|").slice(1, -1).map(clean), n: i + 1, t })).filter((r) => /^\s*\|/.test(r.t) && r.cells.length >= 2 && !/^[-: ]+$/.test(r.cells[0]) && !/^original path$/i.test(r.cells[0]));
  const dest = (c) => c.startsWith("docs/_archive/") ? c : `docs/_archive/${c}`;
  const counts = new Map;
  for (const r of rows)
    counts.set(dest(r.cells[1]), (counts.get(dest(r.cells[1])) ?? 0) + 1);
  for (const f of files) {
    const n = counts.get(f) ?? 0;
    if (n !== 1)
      p.add(p.exists(idx) ? idx : f, 1, "H7", "FAIL", `${f} has ${n} row(s) in docs/_archive/index.md; one row per archived file`);
  }
  for (const r of rows)
    if (!p.exists(dest(r.cells[1])))
      p.add(idx, r.n, "H7", "FAIL", `row points at ${r.cells[1]}, which does not exist; no row without a file`);
}

// scripts/lib/hygiene-repo.ts
var EMAIL2 = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;
var SECRETS = [
  [/(?<![\w])\d{8,10}:[A-Za-z0-9_-]{35}(?![\w-])/, "Telegram bot token"],
  [/\bsk_live_[A-Za-z0-9]{10,}/, "Stripe live key"],
  [/\bwhsec_[A-Za-z0-9]{10,}/, "Stripe webhook secret"],
  [/\bghp_[A-Za-z0-9]{20,}/, "GitHub token"],
  [/\bxox[bap]-[A-Za-z0-9-]{10,}/, "Slack token"],
  [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key id"],
  [/ExponentPushToken\[[A-Za-z0-9_-]{10,}\]/, "Expo push token"],
  [/\beas_[A-Za-z0-9]{20,}/, "Expo access token"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, "Google API key"],
  [/\bfal_[A-Za-z0-9_-]{20,}/, "fal key"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, "JWT"],
  [/\b[a-z][a-z0-9+.-]*:\/\/([^\s:@\/<>\[\]{}$*]+):([^\s@\/<>\[\]{}$*]+)@([^\s\/]+)/i, "connection string with credentials", (m) => placeholderPassword(m[2]) || placeholderName(m[1]) || placeholderName(m[3]) || reservedHost(m[3])]
];
var placeholderPassword = (pw) => pw.length <= 3 || /^(pass|password|secret|redacted|x{3,}\W*)$/i.test(pw);
var placeholderName = (s) => s.replace(/:\d+$/, "").split(/[.:\-_]/).some((word) => /^(?:fake|example|test)(?:db|user|host|ref|\d+)?$/i.test(word));
function reservedHost(raw) {
  const h = raw.replace(/:\d+$/, "").replace(/[.,;:)'"`\]]+$/, "").toLowerCase();
  return !h.includes(".") || h === "127.0.0.1" || /\.(example|test|invalid|localhost)$/.test(h) || h.startsWith("example.");
}
var PHONE = /(?<![\w.+-])(?:01\d[- ]?\d{3,4}[- ]?\d{4}|\+\d{8,15})(?![\w-]|\.\d)/g;
var shortE164 = (n) => n.startsWith("+") && n.length - 1 < 10;
var HEX64 = /(?<![0-9a-fA-F])[0-9a-fA-F]{64}(?![0-9a-fA-F])/;
var SECRET_WORD = /secret|token|key|password|webhook|bearer/i;
var HASH_WORD = /sha-?256|sha-?512|hash|checksum|digest/i;
function visibility(p) {
  const line = p.read("docs/README.md").split(`
`).find((l) => /^\s*harness:\s*mandate\s/i.test(l)) ?? "";
  return line.match(/\bvisibility:\s*(public|private)\b/i)?.[1].toLowerCase();
}
var SHARED_DIR = /^(skills|agents|templates)\//;
var startRe = (names) => new RegExp(`(?<![\\w])(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "i");
function hygieneRepo(p) {
  const names = ownerNames(p);
  const nameRe = names.length ? wordRe(names) : null;
  const sharedRe = names.length && p.exists(".claude-plugin/plugin.json") ? startRe(names) : null;
  const allowed = publicEmails(p);
  const phones = publicPhones(p);
  const level = visibility(p) === "public" ? "FAIL" : "WARN";
  const priv = visibility(p) === "private", pinned = pinnedRecords(p);
  for (const rel of repoFiles(p)) {
    const lines = p.read(rel).split(`
`);
    let phone = false, mail = false, secret = false, name = false;
    lines.forEach((t, i) => {
      if (!mail) {
        for (const m of t.matchAll(EMAIL2))
          if (!/^example\.com$/i.test(m[1]) && !allowed.has(m[0].toLowerCase()) && !t.slice(0, m.index).split(/\s/).pop().includes("://")) {
            p.add(rel, i + 1, "H4", priv && rel.startsWith("docs/") && pinned.some((re) => re.test(rel)) ? "WARN" : "FAIL", `e-mail address ${m[0]}; use example.com or [redacted], or declare it in docs/workflow.md as "- public-emails: [name@domain]"`);
            mail = true;
            break;
          }
      }
      if (!phone) {
        for (const m of t.matchAll(PHONE))
          if (!shortE164(m[0]) && !phones.has(phoneKey(m[0]))) {
            p.add(rel, i + 1, "H8", "FAIL", `phone number ${m[0]}; write [redacted phone], or declare it in docs/workflow.md as "- public-phones: [number]"`);
            phone = true;
            break;
          }
      }
      if (!secret)
        for (const [re, what, skip] of SECRETS) {
          if ([...t.matchAll(new RegExp(re.source, re.flags + "g"))].some((m) => !skip?.(m))) {
            p.add(rel, i + 1, "H5", "FAIL", `secret-shaped value (${what}); redact it and rotate the secret`);
            secret = true;
            break;
          }
        }
      if (!secret && HEX64.test(t) && SECRET_WORD.test(t) && !HASH_WORD.test(t)) {
        p.add(rel, i + 1, "H5", "FAIL", "secret-shaped value (64-character hex value beside a secret keyword); redact it and rotate the secret, or drop the keyword if it is a plain hash");
        secret = true;
      }
      if (!name && sharedRe && SHARED_DIR.test(rel) && sharedRe.test(t)) {
        p.add(rel, i + 1, "H6", "FAIL", `owner name, or a handle built on it, in a shared plugin file (skills/, agents/ and templates/ reach every project); refer to "the owner"`);
        name = true;
      }
      if (!name && nameRe && !(rel === "docs/workflow.md" && /owner-names:/i.test(t)) && nameRe.test(t)) {
        p.add(rel, i + 1, "H6", level, `owner name found${level === "FAIL" ? " in a public repository" : " (visibility not declared public)"}; refer to "the owner"`);
        name = true;
      }
    });
  }
  archiveIndex(p);
}

// scripts/lib/structure.ts
var MINIMAL = ["README.md", "AGENTS.md", "CLAUDE.md", "STATE.md"];
var STANDARD = [
  "CHANGELOG.md",
  "docs/README.md",
  "docs/OWNER-QUEUE.md",
  "docs/roadmap.md",
  "docs/workflow.md",
  "docs/inbox.md",
  "docs/lessons.md",
  "docs/product/brief.md",
  "docs/architecture/overview.md",
  "docs/decisions/",
  "docs/slices/",
  "docs/records/",
  ".claude/"
];
var FULL = ["docs/architecture/code-map.md", "docs/runbooks/"];
var UI_FILES = { minimal: [], standard: ["DESIGN.md"], full: ["DESIGN.md", "docs/product/flows.md", "docs/design/"] };
var DB_FILES = { minimal: [], standard: ["docs/architecture/schema.md"], full: ["docs/architecture/schema.md"] };
var RETIRED = ["handover.md", "workflow-state.md", "agent_team.md", "risky_areas.md", "gates.md"];
var RETIRED_MSG = 'retired path (HARNESS.md \xA72, "Retired paths")';
var names = (p, dir) => p.exists(dir || ".") && statSync2(p.path(dir || ".")).isDirectory() ? readdirSync2(p.path(dir || "."), { withFileTypes: true }).filter((e) => !e.isDirectory()).map((e) => e.name) : [];
function required(profile, ui, db) {
  const set = [...MINIMAL, ...profile === "minimal" ? [] : STANDARD, ...profile === "full" ? FULL : []];
  return [...set, ...ui === "yes" ? UI_FILES[profile] : [], ...db === "yes" ? DB_FILES[profile] : []];
}
function layerFor(rel) {
  if (/^docs\/(OWNER-QUEUE|roadmap|inbox)\.md$/.test(rel))
    return "state";
  if (/^docs\/slices\/.*\/gates\.md$/.test(rel))
    return "records";
  if (rel === "STATE.md")
    return "state";
  if (rel === "CHANGELOG.md")
    return "records";
  return "knowledge";
}
function structure(p) {
  const dec = readDeclaration(p);
  const known = (t) => !!t && PROFILES.includes(t);
  let profile = "minimal";
  if (!dec.profile)
    p.add(dec.source, 1, "S8", "FAIL", "no profile declared (docs/README.md declaration line, or the AGENTS.md header at Minimal)");
  else if (!known(dec.profile))
    p.add(dec.source, 1, "S6", "FAIL", `profile must be one of ${PROFILES.join(", ")} (got "${dec.profile}")`);
  else
    profile = dec.profile;
  if (dec.docsProfile && dec.agentsProfile && dec.docsProfile !== dec.agentsProfile)
    p.add("docs/README.md", 1, "S7", "FAIL", `profile "${dec.docsProfile}" here but "${dec.agentsProfile}" in the AGENTS.md header`);
  for (const [k, a, b] of [["UI", dec.docsUi, dec.agentsUi], ["DB", dec.docsDb, dec.agentsDb]])
    if (a && b && a !== b)
      p.add("docs/README.md", 1, "S7", "FAIL", `${k} "${a}" here but "${b}" in the AGENTS.md header`);
  if (dec.docsMalformed && dec.agentsProfile && dec.agentsProfile !== "minimal")
    p.add("docs/README.md", 1, "S6", "FAIL", "declaration line missing or malformed (Harness: mandate X \xB7 Profile: Y \xB7 UI: yes|no \xB7 DB: yes|no)");
  for (const f of required(profile, dec.ui, dec.db)) {
    if (!p.exists(f.replace(/\/$/, "")))
      p.add(f, 1, "S1", "FAIL", `required at ${profile} profile${/DESIGN|flows|design\/|schema/.test(f) ? " with this UI/DB declaration" : ""} but missing`);
  }
  if (profile === "standard" && dec.ui === "yes" && !p.exists("docs/design/words.md"))
    p.add("docs/design/words.md", 1, "S1", "WARN", "docs/design/words.md is missing: at Standard with UI: yes it holds every interface string before a component shows it");
  if (profile !== "minimal") {
    for (const [k, v] of [["UI", dec.ui], ["DB", dec.db]])
      if (v !== "yes" && v !== "no")
        p.add(dec.source, 1, "S1", "WARN", `${k}: yes|no not declared`);
  }
  const vis = visibility(p);
  if (!p.exists("LICENSE") && vis !== "private")
    p.add("LICENSE", 1, "S1", "WARN", vis === "public" ? "LICENSE missing: docs/README.md declares Visibility: public, and a public repository needs a licence or a deliberate all-rights-reserved notice" : "LICENSE missing (required if the repository is public; docs/README.md declares no Visibility)");
  for (const dir of ["", "docs/"])
    for (const name of names(p, dir))
      if (RETIRED.includes(name.toLowerCase()) && p.seen(dir + name))
        p.add(dir + name, 1, "S2", "FAIL", RETIRED_MSG);
  if (p.seen("docs/backlog.md"))
    p.add("docs/backlog.md", 1, "S2", "FAIL", RETIRED_MSG);
  const ver = dec.version?.match(/^(\d+)\.(\d+)\.\d+$/);
  const vfile = process.env.MANDATE_VERSION_FILE ?? (EMBEDDED_VERSION ? "" : join2(import.meta.dir, "../../VERSION"));
  const plugin = EMBEDDED_VERSION && !process.env.MANDATE_VERSION_FILE ? EMBEDDED_VERSION.match(/^(\d+)\.(\d+)\./) : existsSync2(vfile) ? readFileSync2(vfile, "utf8").trim().match(/^(\d+)\.(\d+)\./) : null;
  if (!ver)
    p.add(dec.source, 1, "S5", "FAIL", `Mandate version missing or not x.y.z (got "${dec.version ?? ""}")`);
  else if (!plugin)
    p.add(dec.source, 1, "S5", "FAIL", "plugin VERSION file missing or unreadable; cannot compare");
  else if (ver[1] !== plugin[1] || Math.abs(+ver[2] - +plugin[2]) > 1)
    p.add(dec.source, 1, "S5", "FAIL", `Mandate ${dec.version} is more than one minor from the plugin (${plugin[1]}.${plugin[2]})`);
  if (p.exists(".mandate/mandate-check.mjs")) {
    const head2 = p.read(".mandate/mandate-check.mjs").split(`
`).slice(0, 5).join(`
`);
    const bv = head2.match(/^\/\/ mandate-check-version:\s*(\d+)\.(\d+)\.\d+\s*$/m);
    if (!bv)
      p.add(".mandate/mandate-check.mjs", 1, "S9", "FAIL", "vendored bundle has no `// mandate-check-version: x.y.z` comment in its first lines");
    else if (!ver)
      p.add(".mandate/mandate-check.mjs", 1, "S9", "FAIL", "cannot compare the vendored bundle: declared Mandate version missing or not x.y.z");
    else if (bv[1] !== ver[1] || Math.abs(+bv[2] - +ver[2]) > 1)
      p.add(".mandate/mandate-check.mjs", 1, "S9", "FAIL", `vendored bundle ${bv[0].match(/\d+\.\d+\.\d+/)[0]} is more than one minor from the declared Mandate version ${dec.version}; recopy dist/mandate-check.mjs`);
    vendoredBeside(p, bv?.[0].match(/\d+\.\d+\.\d+/)[0]);
  }
  const hdrFiles = ["AGENTS.md", "STATE.md", "DESIGN.md", "CLAUDE.md", "CHANGELOG.md"].filter((f) => p.seen(f));
  const pinned = pinnedRecords(p), examples = exampleDirs(p);
  for (const rel of [...hdrFiles, ...p.walk("docs").filter((f) => f.endsWith(".md"))]) {
    if (/^docs\/records\//.test(rel)) {
      recordLayer(p, rel);
      continue;
    }
    if (/^docs\/_archive\//.test(rel) || /\/_/.test(rel) || inExample(examples, rel))
      continue;
    const h = parseHeader(p.read(rel));
    const isRoot = !rel.includes("/");
    if (!h) {
      if (!isRoot || rel === "AGENTS.md" || rel === "STATE.md")
        p.add(rel, 1, "S3", "FAIL", "no header comment");
      continue;
    }
    const f = h.fields;
    if (rel === "STATE.md" && !/^\d{4}-\d\d-\d\d$/.test(f.verified ?? "") && !/^verified:\s*\d{4}-\d\d-\d\d/m.test(p.read(rel)))
      p.add(rel, h.line, "S3", "FAIL", "STATE.md needs a `verified: YYYY-MM-DD` line");
    if (rel === "AGENTS.md") {
      if (!f.mandate || !/^\d{4}-\d\d-\d\d$/.test(f.verified ?? ""))
        p.add(rel, h.line, "S3", "FAIL", "header needs mandate and verified (YYYY-MM-DD); profile is checked by S6/S8");
      continue;
    }
    const layer = f.layer?.split(/\s/)[0], status = f.status?.split(/\s/)[0];
    if (!LAYERS.includes(layer) || !STATUSES.includes(status))
      p.add(rel, h.line, "S3", "FAIL", `layer/status invalid (layer=${f.layer}, status=${f.status})`);
    else if (layer !== "records" && rel.startsWith("docs/") && !/^\d{4}-\d\d-\d\d$/.test(f.verified ?? ""))
      p.add(rel, h.line, "S3", "FAIL", "verified date missing or not YYYY-MM-DD");
    const want = layerFor(rel);
    const pinnedOk = layer === "records" && pinned.some((re) => re.test(rel)) && listedPinned(p, rel);
    if (want && layer && layer !== want && !pinnedOk)
      p.add(rel, h.line, "S4", "FAIL", `layer "${layer}" does not match its place (expected ${want})`);
  }
}
function recordLayer(p, rel) {
  const h = parseHeader(p.read(rel)), layer = h?.fields.layer?.split(/\s/)[0];
  if (h && layer && layer !== "records")
    p.add(rel, h.line, "S4", "WARN", `layer "${layer}" in a record (expected records); set the header to layer: records \xB7 status: record`);
}
function vendoredBeside(p, bundle) {
  const copies = [
    [".mandate/RULES.md", /^<!-- mandate-rules-version:\s*(\d+\.\d+\.\d+)\s*-->\s*$/m],
    [".mandate/gate-check.mjs", /^\/\/ gate-check-version:\s*(\d+\.\d+\.\d+)\s*$/m]
  ];
  for (const [f, re] of copies) {
    if (!p.exists(f)) {
      p.add(f, 1, "S9", "FAIL", `${f} missing beside the vendored bundle; copy the four files of dist/ into .mandate/ together`);
      continue;
    }
    const v = p.read(f).split(`
`).slice(0, 5).join(`
`).match(re)?.[1];
    if (!v)
      p.add(f, 1, "S9", "FAIL", `${f} has no version line in its first lines`);
    else if (bundle && v !== bundle)
      p.add(f, 1, "S9", "FAIL", `${f} is ${v} but the vendored bundle is ${bundle}; copy the four files of dist/ into .mandate/ together`);
  }
  if (p.exists("AGENTS.md") && !p.read("AGENTS.md").includes(".mandate/RULES.md"))
    p.add("AGENTS.md", 1, "S9", "WARN", "AGENTS.md does not point to .mandate/RULES.md, Mandate's rules in one page (section 7)");
}

// scripts/lib/budgets.ts
import { statSync as statSync3 } from "fs";

// scripts/lib/git.ts
function git(p) {
  if (!p.exists(".git"))
    return null;
  const run = (...a) => {
    const r = Bun.spawnSync(["git", "-C", p.root, ...a]);
    return r.exitCode === 0 ? r.stdout.toString().trim() : null;
  };
  return {
    commitExists: (h) => run("cat-file", "-e", `${h}^{commit}`) !== null,
    behind: (h) => {
      const heads = (run("for-each-ref", "--format=%(symref)", "refs/remotes/*/HEAD") ?? "").split(`
`).filter(Boolean);
      const def = ["refs/remotes/origin/main", "refs/remotes/backup/main", ...heads].find((r) => run("rev-parse", "--verify", "-q", `${r}^{commit}`) !== null);
      const n = run("rev-list", "--count", `${h}..${def ?? "HEAD"}`);
      return n === null ? null : Number(n);
    },
    headDate: () => run("log", "-1", "--format=%cs"),
    headMessage: () => run("log", "-1", "--format=%s")
  };
}

// scripts/lib/budgets.ts
var FILE_BUDGETS = [
  [/^AGENTS\.md$/, 150],
  [/^CLAUDE\.md$/, 20],
  [/^STATE\.md$/, 80],
  [/^DESIGN\.md$/, 200],
  [/^docs\/README\.md$/, 100],
  [/^docs\/OWNER-QUEUE\.md$/, 80],
  [/^docs\/roadmap\.md$/, 30],
  [/^docs\/workflow\.md$/, 120],
  [/^docs\/product\/brief\.md$/, 200],
  [/^docs\/architecture\/overview\.md$/, 300],
  [/^docs\/decisions\/\d{4}-.*\.md$/, 80],
  [/^docs\/design\/ux-writing\.md$/, 150],
  [/^docs\/slices\/[^_][^/]*\/brief\.md$/, 200],
  [/^docs\/slices\/[^_][^/]*\/spec\.md$/, 300],
  [/^docs\/slices\/[^_][^/]*\/plan\.md$/, 200],
  [/^docs\/slices\/[^_][^/]*\/tasks\.md$/, 150],
  [/^docs\/slices\/[^_][^/]*\/epic\.md$/, 150]
];
var READ_FIRST_FAIL_FROM = "2026-12-14";
var AGENTS_SECTIONS = { "1": 5, "2": 15, "3": 8, "4": 15, "5": 10, "6": 25, "7": 10, "8": 15 };
var STATE_SECTIONS = { now: 15, next: 10, blocked: 10, "direction in force": 10, "owner items": 15, measurements: 10 };
var BRIEF_SECTIONS = {
  "who it is for": 20,
  "the job and the promise": 20,
  "how it earns its keep": 15,
  "non-goals": 20,
  constraints: 20,
  "success measures": 15,
  "bets in force": 20,
  glossary: 30
};
var OVERVIEW_SECTIONS = {
  "what it is": 10,
  "system context": 30,
  containers: 50,
  "key runtime flows": 60,
  data: 20,
  "cross-cutting": 50,
  "environments and deploy path": 30,
  "constraints and debts": 30,
  "code map": 5
};
function sections(text, key) {
  const out = [];
  const unclosed = [];
  const lines = text.split(`
`);
  let cur = null;
  let fence = null;
  let broken = false;
  lines.forEach((l, i) => {
    const f = l.match(/^ {0,3}(```|~~~)/)?.[1];
    if (fence !== null && broken && /^## /.test(l))
      fence = null;
    else if (f && (fence === null || fence === f)) {
      if (fence)
        fence = null;
      else {
        fence = f;
        broken = !lines.slice(i + 1).some((x) => new RegExp(`^ {0,3}${f}`).test(x));
        if (broken)
          unclosed.push(i + 1);
      }
    }
    if (fence === null && !f && /^#{1,2} /.test(l)) {
      const k = /^## /.test(l) ? key(l.slice(3).trim()) : null;
      cur = k ? { key: k, line: i + 1, n: 0 } : null;
      if (cur)
        out.push(cur);
    } else if (cur && l.trim())
      cur.n++;
  });
  return { out, unclosed };
}
function checkSections(p, file, rule, budgets, key) {
  const { out, unclosed } = sections(p.read(file), key);
  for (const line of unclosed)
    p.add(file, line, "B7", "WARN", "unclosed code fence; section budgets read it as closed at the next ## heading");
  for (const s of out)
    if (s.n > budgets[s.key])
      p.add(file, s.line, rule, "FAIL", `section "${s.key}" has ${s.n} lines, budget ${budgets[s.key]}`);
}
var byPrefix = (b) => (h) => Object.keys(b).find((k) => h.toLowerCase().startsWith(k)) ?? null;
function budgets(p, chainClock = () => new Date) {
  for (const f of ["AGENTS.md", "CLAUDE.md", "STATE.md", "DESIGN.md", ...p.walk("docs").filter((x) => x.endsWith(".md"))]) {
    const hit = FILE_BUDGETS.find(([re]) => re.test(f));
    if (hit && p.lines(f) > hit[1])
      p.add(f, hit[1] + 1, "B1", "FAIL", `${p.lines(f)} lines, budget ${hit[1]}`);
  }
  if (p.exists("AGENTS.md")) {
    checkSections(p, "AGENTS.md", "B2", AGENTS_SECTIONS, (h) => h.match(/^(\d)\./)?.[1] ?? null);
    const head2 = p.read("AGENTS.md").split(`
`).slice(1).findIndex((l) => l.startsWith("## "));
    const hdr = p.read("AGENTS.md").split(`
`).slice(1, head2 < 0 ? undefined : head2 + 1).filter((l) => l.trim()).length;
    if (hdr > 3)
      p.add("AGENTS.md", 2, "B2", "FAIL", `header comment has ${hdr} lines, budget 3`);
  }
  checkSections(p, "STATE.md", "B3", STATE_SECTIONS, byPrefix(STATE_SECTIONS));
  checkSections(p, "docs/product/brief.md", "B6", BRIEF_SECTIONS, byPrefix(BRIEF_SECTIONS));
  checkSections(p, "docs/architecture/overview.md", "B6", OVERVIEW_SECTIONS, byPrefix(OVERVIEW_SECTIONS));
  const unscoped = p.walk(".claude/rules").filter((f) => f.endsWith(".md") && !f.endsWith("README.md")).filter((f) => !/^paths:/m.test(p.read(f).match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] ?? ""));
  const ruleLines = unscoped.reduce((n, f) => n + p.lines(f), 0);
  if (ruleLines > 50)
    p.add(".claude/rules", 1, "B4", "FAIL", `unscoped rules total ${ruleLines} lines, budget 50`);
  const slice = currentSlice(p);
  const chainFiles = ["AGENTS.md", "CLAUDE.md", "STATE.md", "docs/README.md", ...slice ? [slice] : [], ...unscoped];
  const chain = chainFiles.filter((f) => !unscoped.includes(f)).reduce((n, f) => n + p.lines(f), ruleLines);
  if (chain > 600)
    p.add("AGENTS.md", 1, "B5", "FAIL", `read-first chain is ${chain} lines, budget 600${slice ? ` (current slice ${slice.split("/")[2]})` : ""}`);
  const chainAsOf = git(p)?.headDate() ?? chainClock().toISOString().slice(0, 10);
  const chainLevel = chainAsOf >= READ_FIRST_FAIL_FROM ? "FAIL" : "WARN";
  const chainWhen = chainLevel === "WARN" ? `; it fails from ${READ_FIRST_FAIL_FROM}` : "";
  let words = 0;
  for (const f of chainFiles.filter((x) => p.exists(x))) {
    const text = p.read(f);
    words += text.split(/\s+/).filter(Boolean).length;
    text.split(`
`).forEach((l, i) => {
      const n = [...l].length;
      if (n > 600)
        p.add(f, i + 1, "B8", chainLevel, `line of ${n} characters in a read-first file, budget 600${chainWhen}`);
    });
  }
  if (words > 6000)
    p.add("AGENTS.md", 1, "B9", chainLevel, `read-first chain is ${words} words, budget 6,000${chainWhen}`);
}
function currentSlice(p) {
  const dirs = p.walk("docs/slices").map((f) => f.split("/")[2]).filter((d, i, a) => !d.startsWith("_") && a.indexOf(d) === i).filter((d) => p.exists(`docs/slices/${d}/brief.md`));
  const m = (d) => statSync3(p.path(`docs/slices/${d}`)).mtimeMs;
  const num = (d) => parseInt(d.match(/^\d+/)?.[0] ?? "-1", 10);
  dirs.sort((a, b) => m(b) - m(a) || num(b) - num(a) || (a < b ? 1 : -1));
  return dirs[0] ? `docs/slices/${dirs[0]}/brief.md` : null;
}

// scripts/lib/links.ts
import { dirname, join as join3, normalize } from "path";

// scripts/lib/onehome.ts
import { readdirSync as readdirSync3 } from "fs";
function prose(text) {
  let fence = false;
  return text.split(`
`).map((t, i) => ({ t, n: i + 1 })).filter(({ t }) => {
    if (/^ {0,3}(```|~~~)/.test(t)) {
      fence = !fence;
      return false;
    }
    return !fence;
  });
}
var ROADMAP = "docs/roadmap.md";
function onehome(p) {
  const md = [...readdirSync3(p.root).filter((f) => f.endsWith(".md") && p.visible(f)), ...p.walk("docs").filter((f) => f.endsWith(".md"))];
  const examples = exampleDirs(p);
  for (const rel of md) {
    if (rel === "STATE.md" || rel === ROADMAP || inert(rel) || inExample(examples, rel))
      continue;
    const hit = prose(p.read(rel)).find(({ t }) => /^##\s+Now\s*$/i.test(t));
    if (hit)
      p.add(rel, hit.n, "O1", "FAIL", 'a second "## Now" heading; current state has a single source of truth, STATE.md');
  }
  if (p.exists("docs/roadmap.md")) {
    const text = p.read("docs/roadmap.md");
    const hdr = parseHeader(text)?.line;
    for (const { t, n } of prose(text))
      if (n !== hdr && (/^Status:/i.test(t) || /verified:/i.test(t))) {
        p.add("docs/roadmap.md", n, "O2", "FAIL", "status prose in the roadmap; the roadmap holds direction, status lives in STATE.md");
        break;
      }
  }
  for (const rel of p.walk("docs/slices").filter((f) => /\/(spec|plan)\.md$/.test(f))) {
    const hit = prose(p.read(rel)).find(({ t }) => /^(VERDICT|COUNCIL):/.test(t));
    if (hit)
      p.add(rel, hit.n, "O3", "FAIL", "verdict or council text in a spec or plan; reviews are records under docs/records/");
  }
}

// scripts/lib/links.ts
var LINK = /!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^)]*["'])?\s*\)/g;
var slug = (h) => h.trim().toLowerCase().replace(/[`*_~]/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-");
function anchors(text) {
  const seen = new Map, out = new Set;
  for (const { t } of prose(text)) {
    const m = t.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
    if (!m)
      continue;
    const s = slug(m[1]), n = seen.get(s) ?? 0;
    seen.set(s, n + 1);
    out.add(n ? `${s}-${n}` : s);
  }
  return out;
}
function links(p, files) {
  for (const rel of files) {
    const level = inert(rel) ? "WARN" : "FAIL";
    for (const { t, n } of prose(p.read(rel))) {
      for (const m of t.replace(/`[^`]*`/g, "").matchAll(LINK)) {
        const [path, frag] = m[1].split("#");
        if (/^[a-z][a-z0-9+.-]*:/i.test(m[1]) || m[1].startsWith("/") || !path && !frag)
          continue;
        const target = path ? normalize(join3(dirname(rel), decodeURI(path.split("?")[0]))) : rel;
        if (target.startsWith("..") || !p.exists(target)) {
          p.add(rel, n, "H2", level, `dead link: ${m[1]} (no such file)`);
          continue;
        }
        if (frag && target.endsWith(".md") && !anchors(p.read(target)).has(frag.toLowerCase()))
          p.add(rel, n, "H2", level, `dead link: ${m[1]} (no heading "${frag}" in ${target})`);
      }
    }
  }
}

// scripts/lib/placeholders.ts
import { readFileSync as readFileSync3, readdirSync as readdirSync4, statSync as statSync4 } from "fs";
import { dirname as dirname2, join as join4, relative } from "path";

// scripts/lib/retired-names.ts
var S = "stan" + "dard";
var Ti = "ti" + "er";
var Ca = "ca" + "st";
var Pl = "pla" + "nt";
var La = "la" + "ne";
var ph = (...w) => w.join(" ") + "s?";
var words = (...w) => w.join(" ");
var row = (section, name, src, sample) => ({ section, name, re: new RegExp(src, "gi"), sample });
var RETIRED2 = [
  row("2", `${S}.md (now HARNESS.md)`, `\\b${S}\\.md\\b`, `see ${S.toUpperCase()}.md \xA73`),
  row("2", `${S}-check or ${S} check (now mandate-check)`, `\\b${S}[ -]checks?\\b`, `bun ${S}-check.ts`),
  row("2", `.${S}/ (now .mandate/)`, `(?<!\\.\\.)\\.${S}\\b`, `copy .${S}/ by hand`),
  row("2", `the ${S}: header key (now mandate:)`, `<!-- ?${S}:`, `<!-- ${S}: 0.1.0 -->`),
  row("2", `the ${S}: declaration (now Harness:)`, `\\b${S}: ?mandate\\b`, `${S}: mandate 0.1.0`),
  row("2", `${S}_ variables (now MANDATE_)`, `\\b_?_?${S}_[a-z]`, `${S.toUpperCase()}_GEN_DATE`),
  row("2", `adopt-${S} (now adopt-mandate)`, `\\badopt-${S}\\b`, `001-adopt-${S}`),
  row("2", `${Ti}: key or value (now profile:)`, `\\b${Ti}: ?<?(minimal|${S}|full)\\b`, `${Ti}: full`),
  row("2", `--${Ti} (now --profile)`, `--${Ti}\\b`, `--${Ti} minimal`),
  row("2", `repository ${Ti} (now profile)`, `\\b(repository|minimal|${S}|full)[ -]${Ti}s?\\b`, words("the", "repository", Ti)),
  row("2", "State rule ids (now ST1 to ST7)", `((rules?|lint|check) t[1-7]\\b|\\bt1[\u2013-]t7\\b|"t[1-7]"|\\bt[1-7]: "\xA7)`, words("rule", "T" + "7", "warns")),
  row("2", `${Ca} (now roster)`, `\\b${Ca}s?\\b`, words("feature", Ca + "s")),
  row("3", words("unit", "of", "work", "(now slice)"), `\\b${words("unit", "of", "work").replace("unit", "units?")}\\b`, words("a", "unit", "of", "work")),
  row("3", words("task", "brief", "(now brief)"), `\\btask[ -]${ph("brief")}\\b`, words("the", "task", "brief")),
  row("3", words("dispatch", "prompt", "(now brief)"), `\\b${ph("dispatch", "prompt")}\\b`, words("the", "dispatch", "prompt")),
  row("3", words("verification", "command", "without", "full", "(now gate)"), `(?<!full[ -])\\b${ph("verification", "command")}\\b`, words("the", "verification", "command")),
  row("3", words("evidence", "cell", "(now stamp)"), `\\b${ph("evidence", "cell")}\\b`, words("an", "evidence", "cell")),
  row("3", `${Pl}ed defect or bug (now seeded defect)`, `\\b${Pl}s?[ -]((a|an|the|its|one|two|three|some|each|\\d+) (\\w+ )?)?(defect|bug)s?\\b|\\b${Pl}(ed|ing)[ -](\\w+ ){0,2}(defect|bug)s?\\b|\\b(defect|bug)s? ((is|are|was|were|been|being|we|they|you) )?${Pl}ed\\b`, `${Pl} a defect`),
  row("3", words("pre-flight", "review", "(now pre-flight check)"), "\\b" + words("pre-flight", "review"), words("the", "pre-flight", "review")),
  row("3", words("one", "home", "(now single source of truth)"), `\\bone[ -]homes?\\b`, words("one", "home")),
  row("3", words("main", "session", "or", "main", "agent", "session", "(now orchestrator)"), `\\b${words("main", "(agent )?" + "session")}s?\\b`, words("the", "main", "session")),
  row("3", `bare ${La} (now review ${La})`, `(?<!review[ -])\\b${La}s?\\b`, words("one", La, "each")),
  row("3", words("full-verification", "gate", "(now full verification command)"), `\\bfull-verification gates?\\b|\\bfull verification gate\\b(?!s)|\\bfull verification gates\\b(?! (every|each)\\b)`, words("the", "full-verification", "gate")),
  row("3", words("lead", "agent", "(now orchestrator; Claude Code says main conversation)"), `\\blead[ -]agents?\\b`, words("the", "lead", "agent")),
  row("3", words("the", "git", "hook", "(now block-dangerous-git)"), `\\b(the|our|this|[\\w-]+['\u2019]s) ${ph("git", "hook")}\\b`, words("the", "git", "hook")),
  row("3", words("the", "Stop", "hook's", "session-end", "wording", "(now the agent finishing its response)"), `\\b(session ${words("tries", "to", "end")}|${words("when", "the", "session", "ends")}|(refus(es|ed|ing)|attempts?|attempting) (ending|to end) the session)\\b`, words("refuses", "ending", "the", "session")),
  row("3", words("Names", "used", "in", "this", "document", "(now the glossary)"), `\\b${words("names", "used", "in", "this", "document")}\\b`, words("Names", "used", "in", "this", "document")),
  row("1", `the, this, our or a written ${S}, as a name for Mandate`, `\\b(the|this|our|a written) ${S}(['\u2019]?s)?\\b(?! (profile|and full|files|set|repositories|error|output|input|library|tool)\\b)`, `the ${S}'s rules`)
];
function acceptedRecord(path, text) {
  if (!/^docs\/decisions\/\d{4}-[^/]+\.md$/.test(path))
    return false;
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  return !!fm && /^status:[ \t]*accepted[ \t]*$/m.test(fm[1]);
}

// scripts/lib/placeholders.ts
var ALLOWED_TAGS = new Set;
var T = "templates/";
var EX = "docs/example/unitconv/";
var at = (rel, ...pre) => pre.map((p) => p + rel);
var SLICE = (f) => at(`docs/slices/_template/${f}`, T, "", EX);
var LEFT_TITLES = new Map([
  ...["brief", "gate ledger", "notes", "plan", "spec", "tasks"].map((k) => [`# <id> \xB7 <slug> \u2014 ${k}`, SLICE(`${k === "gate ledger" ? "gates" : k}.md`)]),
  ["# <epic-id> \xB7 <slug> \u2014 epic", SLICE("epic.md")],
  ["# <id> \xB7 adopt-mandate \u2014 gate ledger", at("docs/slices/_migration/gates.md", T)],
  ["# <Project name>", at("README.md", T)],
  ["# <Project> design", at("DESIGN.md", T)],
  ["# AGENTS.md \u2014 <project>", at("AGENTS.md", T)],
  ["# STATE \u2014 <project>", at("STATE.md", T)],
  ["# Runbook \u2014 <operation>", at("docs/runbooks/_template.md", T, "")],
  ...[
    ["Owner queue", "OWNER-QUEUE"],
    ["Documents", "README"],
    ["Architecture", "architecture/overview"],
    ["Brand", "design/brand"],
    ["Components", "design/components"],
    ["UX writing", "design/ux-writing"],
    ["Words", "design/words"],
    ["Inbox", "inbox"],
    ["Lessons", "lessons"],
    ["Product brief", "product/brief"],
    ["Flows", "product/flows"],
    ["Roadmap", "roadmap"],
    ["Workflow", "workflow"]
  ].map(([k, f]) => [`# ${k} \u2014 <project>`, at(`docs/${f}.md`, T)]),
  ["## <Component>", at("docs/design/components.md", T, "")],
  ["## Core job 1: <name>", at("docs/product/flows.md", T, "")],
  ["### F-03 \xB7 <Object lifecycle>", at("docs/product/flows.md", T, "")],
  ["# Archive index \u2014 <project>", at("docs/_archive/index.md", T)],
  ["# Improve report \u2014 YYYY-MM (copy to docs/records/improve/<date>.md; under 300 words)", at("docs/records/improve/_template.md", T, "", EX)],
  ["# State detail \u2014 YYYY-MM (docs/records/state-detail-<yyyy-mm>.md; created the first time a STATE.md budget pushes detail out)", at("docs/records/state-detail.md", T)]
]);
var ATTR = String.raw`(?:\s+[A-Za-z_:][A-Za-z0-9_.:-]*(?:\s*=\s*(?:[^\s"'=<>\x60]+|'[^']*'|"[^"]*"))?)`;
var TAG = new RegExp(String.raw`<(/?)([A-Za-z][A-Za-z0-9-]*)(?:${ATTR}*\s*/?|\s*)>`, "g");
function closedBrief(text) {
  const lines = text.replace(/\r\n?/g, `
`).split(`
`), h = lines.findIndex((l) => /^# /.test(l));
  return h >= 0 && /^Status: CLOSED(?:\.(?: |$)|$)/.test(lines[h + 1] ?? "");
}
function frozen(root, file, text) {
  const ex = exampleDirs(new Project(root)).find((d) => file.startsWith(d + "/"));
  const rel = ex ? file.slice(ex.length + 1) : file;
  if (acceptedRecord(rel, text.replace(/\r\n?/g, `
`)))
    return true;
  if (!/^docs\/(records\/)?slices\/[^_/][^/]*$/.test(dirname2(rel)))
    return false;
  const brief = join4(root, dirname2(file), "brief.md");
  return regular(brief) && closedBrief(readFileSync3(brief, "utf8"));
}
if (false) {}

// scripts/lib/template-tokens.ts
var TEMPLATE_TOKENS = new Set([
  "<A|B|C>",
  "<Boundary flow, e.g. sign-in>",
  "<Capitalisation; numbers; dates; currency; rules for each language the product ships in, if more than one.>",
  "<Component>",
  "<Direction in two sentences. The one memorable thing. What it must never look like.>",
  '<Existing code, prior decisions and external sources read for this plan, each with its path or link, and what each changed in the approach; "nothing changed" is an answer.>',
  "<External system>",
  "<G-name>",
  "<Grid; spacing use; viewports the design is judged at: e.g. 360\xD7800 and 1440\xD7900.>",
  "<How a person runs or visits it.>",
  "<How the name is written; logo use; clear space; what never to do.>",
  "<Icon set and weight; imagery rules; motion explains, never decorates; 44-pt targets; visible focus; reduced motion respected; labels on every control.>",
  '<Migrations, new tables or fields; or "none". Regenerate docs/architecture/schema.md in this slice if any.>',
  "<Names and the tokens each uses. Details: docs/design/components.md.>",
  "<Navigation: screens and actions>",
  "<One line on status. Licence: see LICENSE.>",
  "<One number that says the slice worked.>",
  "<One paragraph.>",
  "<One paragraph: what it is, for whom, and the one thing that makes it worth using. A public README also says how to run it; never agent instructions or owner items here.>",
  "<One paragraph; link docs/product/brief.md.>",
  "<One sentence. When not to: \u2026>",
  "<One sentence.>",
  "<One sentence: what this shows.>",
  "<PROCEED | STOP \u2014 reason>",
  "<Playwright | Maestro | \u2026>",
  "<Pricing shape, or why it is free. The number that says it works.>",
  "<Project name>",
  "<Project>",
  "<STATE.md section>",
  "<STATE.md \xA7Owner items | docs/OWNER-QUEUE.md>",
  "<Technical approach in a paragraph. Cite docs/architecture/overview.md sections by line range; do not redraw.>",
  "<The council's recommendation and its strongest dissent. For a small question two lines are enough: what the council recommends, and the best argument against it.>",
  '<The decision as a sentence, e.g. "Charge a monthly subscription">',
  '<The decision as a short sentence, e.g. "Use Drizzle over Prisma">',
  "<The job they hire it for. The promise in one sentence. The moment of value.>",
  "<The one or two users, in their words; who it is not for.>",
  "<The option taken and why, one paragraph. The measurable consequence if any.>",
  "<The option the orchestrator recommends and why, in two or three sentences.>",
  "<The typefaces and why; licence; how loaded. Scale use.>",
  "<Three adjectives with an example each.>",
  "<Three to six sentences with the evidence that made this a decision. A decision brief to the owner starts from docs/decisions/_brief.md instead.>",
  "<Three to six sentences: what is decided, why now, and the evidence.>",
  "<Top-level folders, one line each; name the busiest files.>",
  "<Two or three sentences, or a link to docs/architecture/overview.md at Standard profile and up.>",
  "<Two sentences.>",
  "<Up to 25 one-line rules that have cost this project something. Standard profile and up: each ends with (lesson L-NN) or (decision 00NN). Minimal: a plain rule is enough.>",
  "<Up to five lines: the product, for whom, what is live today.>",
  "<VERDICT LINE>",
  "<What is live \xB7 merged but not deployed \xB7 built but not merged. Each line with a commit or date. No adjectives.>",
  "<What this step does>",
  "<Where data lives, ownership, retention. Diagram: docs/architecture/schema.md (generated).>",
  "<Where it differs from the product UI.>",
  "<Why these. Contrast pairs that pass WCAG AA. No pure black or pure white surfaces (decision 00NN).>",
  '<Written when the owner rules: the option taken, the date and the reply. decision-makers becomes "the owner (ruled by owner)", status becomes accepted or rejected, and the waits-on line goes.>',
  "<YYYY-MM-DD \xB7 who/agent \xB7 outcome>",
  "<access/tool/state>",
  "<answer, with its source>",
  "<approved | changes asked>",
  "<assumption>",
  "<bet>",
  "<case>",
  "<check>",
  "<cmd>",
  "<commit>",
  "<condition>",
  "<correctness | security and privacy | performance and a11y | design | words>",
  '<date and reply, or "routine change">',
  "<date, pass|fail>",
  "<date>",
  "<debt>",
  "<decision>",
  "<deploy \xB7 push to main \xB7 read .env* or other secrets \xB7 call paid services \xB7 force-push, reset --hard, rm -rf>",
  "<do>",
  "<e.g. Bun 1.x, TypeScript ESM>",
  "<each option, with its trade-off>",
  "<each tagged verified or inferred>",
  "<epic-id>",
  "<evidence: CI run #, full verification command, manual check>",
  "<exact line to look for>",
  "<exact output>",
  "<expected>",
  "<first name>",
  "<first option>",
  "<gates that fired, from closed slices' gates.md>",
  "<handle>",
  "<how to reverse it>",
  "<how>",
  "<id>",
  "<ids>",
  "<item>",
  "<legal, platform, budget, owner-time constraints every slice inherits>",
  "<minimal|standard|full>",
  "<minutes>",
  "<mitigation>",
  "<n>",
  "<name \u2014 job>",
  "<name \u2014 what differs>",
  "<name>",
  "<none | human-readable mirror of docs/product/brief.md, owner's choice>",
  "<none | name and project key>",
  "<none | which, with date>",
  "<nothing | item>",
  "<number>",
  "<observable result>",
  "<one command that exits 0 when everything passes>",
  "<one line each>",
  "<one line>",
  "<operation>",
  "<outcome>",
  "<path or glob>",
  "<path>",
  "<paths>",
  "<plan | design | release>",
  "<production deploy | data migration | a run billed to a paid account>",
  "<project>",
  `<proposal \u2192 issue on the Mandate repository, or this project's queue or roadmap "Later">`,
  "<public|private>",
  "<question>",
  "<reason>",
  "<rejected pattern>",
  '<reply "x" / click y>',
  "<review-lane>",
  "<reviewer>",
  "<role>",
  "<rule the project applies to every string, for example: no two adjacent surfaces repeat a phrase>",
  "<rule>",
  '<ruling, or "to the owner: decision 00NN">',
  "<second option>",
  "<slice id>",
  "<slice or epic id>",
  "<slug>",
  "<source: hook | agent | owner>",
  "<step>",
  "<string-id>",
  "<term>",
  "<text>",
  "<the AGENTS.md \xA72 full verification command>",
  "<the action and its exact command>",
  "<the command>",
  "<the day the work it blocks needs the answer, YYYY-MM-DD>",
  "<the definition of done, each item checkable>",
  "<the flows or paths that do the job the product brief names>",
  "<the full original line, unchanged>",
  "<the owner's reply>",
  "<the shortened line now in STATE.md>",
  "<tier>",
  "<tokens per slice, fix rounds, owner minutes, from docs/records/measurements.csv>",
  "<tokens>",
  "<two or three sentences>",
  "<user>",
  "<version>",
  "<what could fail>",
  "<what crosses the boundary>",
  "<what it checks, who runs it, evidence>",
  "<what it will not do>",
  "<what must be true when the last slice closes>",
  "<what to do instead>",
  "<what waits on the ruling>",
  "<what waits>",
  "<what, by what, since when>",
  "<why>",
  "<word>",
  "<yes|no>",
  "<yyyy-mm>"
]);

// scripts/lib/unfilled.ts
var ELEMENTS = new Set(("a abbr address area article aside audio b base bdi bdo blockquote body br button canvas caption cite code col " + "colgroup data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head " + "header hgroup hr html i iframe img input ins kbd label legend li link main map mark math menu meta meter nav noscript object ol " + "optgroup option output p picture pre progress q rp rt ruby s samp script search section select slot small source span strong " + "style sub summary sup svg table tbody td template textarea tfoot th thead time title tr track u ul var video wbr").split(" "));
var AUTOLINK = /^(?:[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\s<>]*|[^\s@<>]+@[^\s@<>]+)$/;
var TOKEN = /<[A-Za-z0-9][^<>`\n]{0,199}>/g;
var WHOLE = /^<[A-Za-z0-9][^<>`\n]{0,199}>$/;
var blank = (s) => s.replace(/[^\n]/g, " ");
var show = (tok) => "`" + tok.replace(/\|/g, "/") + "`";
function counts(tok, o = {}) {
  const x = tok.slice(1, -1);
  if (x.includes("=") || x.endsWith("/"))
    return false;
  if (AUTOLINK.test(x))
    return false;
  if (o.elements !== false && ELEMENTS.has(x.split(/\s/)[0].toLowerCase()))
    return false;
  return true;
}
function split(text) {
  let t = text.replace(/\r\n?/g, `
`);
  const fm = /^---\n[\s\S]*?\n---(?:\n|$)/.exec(t);
  if (fm)
    t = blank(fm[0]) + t.slice(fm[0].length);
  const lines = t.split(`
`);
  let fence = null;
  for (let i2 = 0;i2 < lines.length; i2++) {
    const m = /^\s*(?:>\s*)*(`{3,}|~{3,})/.exec(lines[i2]);
    if (fence) {
      const close = m && m[1][0] === fence.ch && m[1].length >= fence.n && lines[i2].trim().replace(/^(>\s*)*/, "").replace(/[`~]+/, "").trim() === "";
      lines[i2] = blank(lines[i2]);
      if (close)
        fence = null;
    } else if (m && !(m[1][0] === "`" && lines[i2].slice(m.index + m[0].length).includes("`"))) {
      fence = { ch: m[1][0], n: m[1].length };
      lines[i2] = blank(lines[i2]);
    }
  }
  t = lines.join(`
`).replace(/<!--[\s\S]*?-->/g, blank);
  const spans = [];
  let out = "", i = 0;
  while (i < t.length) {
    if (t[i] === "\\" && t[i + 1] === "`") {
      out += "  ";
      i += 2;
      continue;
    }
    if (t[i] !== "`") {
      out += t[i++];
      continue;
    }
    let n = 0;
    while (t[i + n] === "`")
      n++;
    const run = "`".repeat(n);
    let j = i + n, end = -1;
    while (j < t.length) {
      const k = t.indexOf(run, j);
      if (k < 0)
        break;
      if (/\n[ \t]*\n/.test(t.slice(i + n, k)))
        break;
      if (t[k + n] === "`") {
        j = k + n;
        while (t[j] === "`")
          j++;
        continue;
      }
      end = k;
      break;
    }
    if (end < 0) {
      out += run;
      i += n;
      continue;
    }
    spans.push({ at: i, inner: t.slice(i + n, end) });
    out += blank(t.slice(i, end + n));
    i = end + n;
  }
  const bare = out.replace(/\]\((<[^<>\n]*>|[^\s()<][^\s()]*(?:\([^\s()]*\)[^\s()]*)*)(?=[ \t]*\n?[ \t]*\)|\s+(?:"[^"]*"|'[^']*'|\([^()]*\))\s*\))/g, (_, d) => "](" + blank(d));
  return { bare, spans };
}
function scan(text, o = {}) {
  const { bare, spans } = split(text), out = [];
  for (const s of spans) {
    const inner = /^ .*[^ ].* $/s.test(s.inner) ? s.inner.slice(1, -1) : s.inner, whole = inner.trim() === inner ? inner : "";
    if (WHOLE.test(whole)) {
      if (counts(whole, o))
        out.push({ at: s.at, token: whole });
    }
  }
  for (const m of bare.matchAll(TOKEN)) {
    const at2 = m.index, end = at2 + m[0].length, before = bare.slice(Math.max(0, at2 - 2), at2), after = bare.slice(end, end + 2);
    if (after[0] === "/" || before.endsWith("/"))
      continue;
    if (/^[-.]</.test(after) || />[-.]$/.test(before))
      continue;
    if (counts(m[0], o))
      out.push({ at: at2, token: m[0] });
  }
  return out.sort((a, b) => a.at - b.at).map((h) => ({ line: text.slice(0, h.at).split(`
`).length, token: h.token }));
}
var ROOTS = [
  "AGENTS.md",
  "CLAUDE.md",
  "STATE.md",
  "README.md",
  "DESIGN.md",
  "docs/README.md",
  "docs/OWNER-QUEUE.md",
  "docs/roadmap.md",
  "docs/workflow.md",
  "docs/inbox.md",
  "docs/lessons.md",
  "docs/architecture/overview.md"
];
function readable2(rel, text) {
  if (rel.split("/").some((s) => s.startsWith("_")))
    return false;
  if (/^docs\/(records|_archive)\//.test(rel))
    return false;
  if (ROOTS.includes(rel) || /^docs\/(product|design)\/[^/]+\.md$/.test(rel))
    return true;
  if (/^docs\/decisions\/\d+-[^/]*\.md$/.test(rel))
    return /^status:\s*proposed\s*$/m.test(/^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? "");
  return /^docs\/slices\/[^/]+\/brief\.md$/.test(rel);
}
function zone(text, head2) {
  const lines = text.split(`
`), at2 = lines.findIndex((l) => head2.test(l)), out = new Set;
  if (at2 < 0)
    return out;
  for (let i = at2 + 1;i < lines.length && !/^## /.test(lines[i]); i++)
    out.add(i + 1);
  return out;
}
var ZONES = {
  "AGENTS.md": [/^## 2\. /, "AGENTS.md section 2, where every agent finds the commands"],
  "STATE.md": [/^## Now\b/, "STATE.md's Now section, which every agent reads first"]
};
function unfilled(p) {
  const profile = readDeclaration(p).profile, t = p.tracked();
  const failArm = (profile === "standard" || profile === "full") && !!t && [...t].some((f) => f.startsWith("docs/records/slices/"));
  const files = [...ROOTS.filter((f) => p.seen(f)), ...["docs/product", "docs/design", "docs/decisions", "docs/slices"].flatMap((d) => p.walk(d))];
  for (const rel of [...new Set(files)]) {
    const text = p.read(rel);
    if (!readable2(rel, text) || frozen(p.root, rel, text))
      continue;
    const hits = [];
    for (const h of scan(text)) {
      if (!TEMPLATE_TOKENS.has(h.token))
        continue;
      hits.push(h);
    }
    const z = failArm && ZONES[rel] ? zone(text, ZONES[rel][0]) : new Set;
    const failing = hits.filter((h) => z.has(h.line)), rest = hits.filter((h) => !z.has(h.line));
    for (const line of [...new Set(failing.map((h) => h.line))])
      p.add(rel, line, "H10", "FAIL", `template placeholder ${show(failing.find((h) => h.line === line).token)} left unfilled in ${ZONES[rel][1]}; fill it`);
    if (rest.length)
      p.add(rel, rest[0].line, "H10", "WARN", `${rest.length} unfilled template placeholder${rest.length > 1 ? "s" : ""}, first ${show(rest[0].token)}; replace each with this project's own text, or delete the line`);
  }
}

// scripts/lib/hygiene.ts
var HOME_PATH = /(?<![\w.\-\/])\/(?:Users|home)\/[^\/\s]+\//;
var ROOT_FILES = ["AGENTS.md", "CLAUDE.md", "STATE.md", "DESIGN.md", "README.md", "CHANGELOG.md"];
function hygiene(p) {
  const docs = p.walk("docs");
  for (const rel of repoFiles(p)) {
    const lines = p.read(rel).split(`
`);
    for (let i = 0;i < lines.length; i++)
      if (HOME_PATH.test(lines[i])) {
        p.add(rel, i + 1, "H1", "FAIL", "absolute home path (/Users/<name>/ or /home/<name>/); use a repo-relative path");
        break;
      }
  }
  links(p, [...ROOT_FILES.filter((f) => p.seen(f)), ...docs].filter((f) => f.endsWith(".md")));
  for (const rel of docs.filter((f) => /^docs\/(records|_archive)\/.*\.md$/.test(f))) {
    const h = parseHeader(p.read(rel));
    if (!h) {
      p.add(rel, 1, "H3", "FAIL", "no header comment on a records or archive file");
      continue;
    }
    const layer = h.fields.layer?.split(/\s/)[0], status = h.fields.status?.split(/\s/)[0];
    if (!LAYERS.includes(layer) || !STATUSES.includes(status))
      p.add(rel, h.line, "H3", "FAIL", `layer/status invalid (layer=${h.fields.layer}, status=${h.fields.status})`);
  }
  hygieneRepo(p);
  unfilled(p);
}

// scripts/lib/entry.ts
var MANIFESTS = ["package.json", "pyproject.toml", "Cargo.toml"];
var SKIP_DIRS = new Set(["node_modules", "fixtures", "templates", "dist", "build", "vendor"]);
var CLAUDE_ONLY = [
  [/(?<![\w\/.\-])\/[a-z][a-z0-9-]*(?![\w\/.\-])/, "a slash command"],
  [/\bhooks?\b(?!\/)/i, "hook"],
  [/\b(Opus|Sonnet|Haiku)\b/, "a Claude model name"],
  [/\bsubagents?\b/i, "subagent"]
];
function numbered(text) {
  const out = [];
  let fence = false;
  text.split(`
`).forEach((l, i) => {
    if (/^ {0,3}(```|~~~)/.test(l))
      fence = !fence;
    const h = !fence && l.match(/^## (\d+)\./);
    if (h)
      out.push({ n: h[1], line: i + 1, body: 0 });
    else if (!fence && /^## /.test(l))
      out.push({ n: "", line: i + 1, body: 0 });
    else if (out.length && l.trim() && !/^<!--.*-->$/.test(l.trim()))
      out[out.length - 1].body++;
  });
  return out;
}
function entry(p) {
  if (p.exists("AGENTS.md")) {
    const text = p.read("AGENTS.md"), secs = numbered(text);
    const got = secs.filter((s) => s.n).map((s) => s.n).join(",");
    if (got !== "1,2,3,4,5,6,7,8")
      p.add("AGENTS.md", 1, "E1", "FAIL", `numbered ## headings must be 1 to 8 in order (got ${got || "none"})`);
    for (const s of secs)
      if (["2", "3", "4", "7"].includes(s.n) && s.body === 0)
        p.add("AGENTS.md", s.line, "E2", "FAIL", `section ${s.n} is empty`);
    const lines = text.split(`
`);
    lines.forEach((l, i) => {
      const hit = CLAUDE_ONLY.find(([re]) => re.test(l));
      if (hit)
        p.add("AGENTS.md", i + 1, "E3", "FAIL", `Claude-only term (${hit[1]}); move it to CLAUDE.md or .claude/rules/`);
    });
    const at2 = lines.findIndex((l) => /^- Full verification/.test(l));
    if (at2 < 0)
      p.add("AGENTS.md", 1, "E6", "FAIL", 'section 2 has no "Full verification" line');
    else {
      const n = (lines[at2].match(/`[^`]+`/g) ?? []).length;
      if (n !== 1)
        p.add("AGENTS.md", at2 + 1, "E6", "FAIL", `"Full verification" line must hold exactly one backtick-quoted command (found ${n})`);
    }
  }
  if (p.exists("CLAUDE.md") && p.read("CLAUDE.md").split(`
`)[0].trim() !== "@AGENTS.md")
    p.add("CLAUDE.md", 1, "E4", "FAIL", "first line must be @AGENTS.md (the 20-line cap is rule B1)");
  for (const rel of nested(p)) {
    const dir = rel.slice(0, -"/AGENTS.md".length);
    if (!MANIFESTS.some((m) => p.exists(`${dir}/${m}`)))
      p.add(rel, 1, "E5", "FAIL", `nested AGENTS.md only in a package folder (${MANIFESTS.join(", ")}); ${dir} has none`);
    else if (p.lines(rel) > 40)
      p.add(rel, 41, "E5", "FAIL", `${p.lines(rel)} lines, nested AGENTS.md budget 40`);
  }
}
var nested = (p) => {
  const ex = exampleDirs(p);
  return p.walk(".", SKIP_DIRS).filter((f) => f.endsWith("/AGENTS.md") && !inert(f) && !inExample(ex, f));
};

// scripts/lib/state.ts
var VERIFIED = /^verified:\s*(\d{4}-\d\d-\d\d) at ([0-9a-f]{7,40}) by (\S.*?)\s*(?:<!--.*)?$/;
var days2 = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
function state(p) {
  const g = git(p);
  if (p.exists("STATE.md")) {
    const lines = p.read("STATE.md").split(`
`);
    const at2 = lines.findIndex((l) => /^verified:/.test(l));
    const m = at2 >= 0 ? lines[at2].match(VERIFIED) : null;
    if (!m)
      p.add("STATE.md", at2 + 1 || 1, "ST1", "FAIL", "verified line must read `verified: YYYY-MM-DD at <7-40 hex commit> by <evidence>`");
    else if (g) {
      const behind = g.commitExists(m[2]) ? g.behind(m[2]) : null;
      if (behind === null && scaffoldLine(m) && noCommit(p))
        p.add("STATE.md", at2 + 1, "ST2", "WARN", "the scaffold's verified line, nothing committed yet: after the first commit put its short hash in place of 0000000 and commit; from the second commit ST2 fails");
      else if (behind === null && scaffoldLine(m) && firstCommit(p))
        p.add("STATE.md", at2 + 1, "ST2", "WARN", "the scaffold's verified line, on the first commit: put this commit's short hash in place of 0000000 and commit; from the second commit ST2 fails");
      else if (behind === null)
        p.add("STATE.md", at2 + 1, "ST2", "FAIL", `commit ${m[2]} is not in this repository`);
      else if (behind > 20)
        p.add("STATE.md", at2 + 1, "ST2", "FAIL", `verified commit is ${behind} commits behind the default branch (limit 20)`);
      const head2 = g.headDate();
      if (head2 && days2(m[1], head2) > 14)
        p.add("STATE.md", at2 + 1, "ST3", "FAIL", `verified ${m[1]} is ${days2(m[1], head2)} days behind HEAD (${head2}); limit 14`);
    }
    const profile = readDeclaration(p).profile;
    if (profile === "standard" || profile === "full") {
      const sec = section(lines, "owner items");
      const own = sec.filter((l) => !/OWNER-QUEUE\.md/.test(l.text));
      if (own.length)
        p.add("STATE.md", own[0].line, "ST4", "FAIL", `owner items above Minimal live in docs/OWNER-QUEUE.md; STATE.md keeps only a pointer (found ${own.length} other line(s))`);
      const ptr = sec.find((l) => !l.text.replace(/^\s*[-*]\s+/, "").trimStart().startsWith("<") && /docs\/OWNER-QUEUE\.md/.test(l.text));
      if (ptr && p.exists("docs/OWNER-QUEUE.md"))
        ownerCount(p, ptr);
    }
  }
  audit(p, g?.headDate() ?? new Date().toISOString().slice(0, 10));
  if (p.exists("docs/OWNER-QUEUE.md"))
    queue(p);
  if (g && p.exists("docs/inbox.md") && /^CLOSE/.test(g.headMessage() ?? "")) {
    const l = p.read("docs/inbox.md").split(`
`).findIndex((x) => /^\s*([-*+]|\d+[.)])\s/.test(x));
    if (l >= 0)
      p.add("docs/inbox.md", l + 1, "ST6", "FAIL", "inbox must be empty on a CLOSE commit; drain it into a slice, lesson, decision, owner item or archive line");
  }
}
var scaffoldLine = (m) => /^0{7}$/.test(m[2]) && /^scaffold, nothing committed yet\b/.test(m[3]);
var noCommit = (p) => Bun.spawnSync(["git", "-C", p.root, "rev-parse", "--verify", "-q", "HEAD"], { stderr: "ignore" }).exitCode !== 0;
function firstCommit(p) {
  const ok = (...a) => Bun.spawnSync(["git", "-C", p.root, ...a], { stderr: "ignore" });
  const firstCommit2 = ok("rev-parse", "--verify", "-q", "HEAD").exitCode === 0 && ok("rev-parse", "--verify", "-q", "HEAD^").exitCode !== 0;
  return firstCommit2 && ok("rev-parse", "--is-shallow-repository").stdout.toString().trim() === "false";
}
var AUDIT = /(?<![\w-])audit:\s*last\s+(\d{4}-\d\d-\d\d)\s*\u00B7\s*next\s+(\d{4}-\d\d-\d\d)(?![\w-])/i;
function audit(p, auditAsOf) {
  const profile = readDeclaration(p).profile;
  const file = profile === "minimal" || !profile && !p.exists("docs/README.md") ? "AGENTS.md" : "docs/README.md";
  const lines = p.read(file).split(`
`).slice(0, file === "AGENTS.md" ? 12 : undefined);
  const at2 = lines.findIndex((l) => /(?<![\w-])audit:\s*last\b/i.test(l));
  const how = "`audit: last YYYY-MM-DD \xB7 next YYYY-MM-DD`";
  if (at2 < 0) {
    if (profile === "standard" || profile === "full")
      p.add(file, 1, "ST7", "WARN", `no harness-audit line ${how}; the harness audit has no due date`);
    if (profile === "minimal")
      p.add(file, 1, "ST7", "WARN", `no harness-audit line ${how} in the AGENTS.md header; the harness audit has no due date`);
    return;
  }
  const m = lines[at2].match(AUDIT);
  if (!m) {
    p.add(file, at2 + 1, "ST7", "WARN", `harness-audit line does not parse; write ${how}`);
    return;
  }
  const late = days2(m[2], auditAsOf);
  if (late > 30)
    p.add(file, at2 + 1, "ST7", "FAIL", `harness audit was due ${m[2]}, ${late} days before ${auditAsOf} (limit 30); run audit-instructions, audit-skills and audit-memory, then set the next date`);
  else if (late > 0)
    p.add(file, at2 + 1, "ST7", "WARN", `harness audit was due ${m[2]}, ${late} days before ${auditAsOf}; it fails after 30 days`);
}
function section(lines, name) {
  const out = [];
  let on = false, comment = false;
  lines.forEach((l, i) => {
    if (/^## /.test(l)) {
      on = l.slice(3).trim().toLowerCase().startsWith(name);
      return;
    }
    if (!on)
      return;
    if (comment) {
      comment = !l.includes("-->");
      return;
    }
    if (/^\s*<!--/.test(l)) {
      comment = !l.includes("-->");
      return;
    }
    if (l.trim())
      out.push({ text: l, line: i + 1 });
  });
  return out;
}
function queueRows(text) {
  const rows = text.split(`
`).map((l) => l.trim()).filter((l) => l.startsWith("|"));
  return rows.slice(1).filter((l) => !/^\|[\s|:-]+\|?$/.test(l)).length;
}
function ownerCount(p, ptr) {
  const n = ptr.text.match(/(\d+)`?\s+open\b/)?.[1], said = n !== undefined ? +n : /\bnone open\b/i.test(ptr.text) ? 0 : null;
  const rows = queueRows(p.read("docs/OWNER-QUEUE.md"));
  if (said !== null && said !== rows)
    p.add("STATE.md", ptr.line, "ST4", "WARN", `the Owner items line says ${said} open, but docs/OWNER-QUEUE.md has ${rows} row(s); write the line from the queue after the queue step of CLOSE`);
}
function queue(p) {
  const rows = p.read("docs/OWNER-QUEUE.md").split(`
`).map((text, i) => ({ text, line: i + 1 })).filter((r) => r.text.trim().startsWith("|"));
  const cells = (t) => t.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const head2 = rows.find((r) => /decision page/i.test(r.text));
  const col = head2 ? cells(head2.text).findIndex((c) => /^decision page$/i.test(c)) : -1;
  if (!head2 || col < 0) {
    p.add("docs/OWNER-QUEUE.md", 1, "ST5", "FAIL", 'table has no "Decision page" column');
    return;
  }
  for (const r of rows) {
    if (r === head2 || /^\|[\s|:-]+\|?$/.test(r.text.trim()))
      continue;
    if (r.text.includes("~~"))
      p.add("docs/OWNER-QUEUE.md", r.line, "ST5", "FAIL", "struck-through row; a ruled item leaves the queue and becomes a decision record");
    if (!/\]\([^)\s]+\)|https?:\/\/\S/.test(cells(r.text)[col] ?? ""))
      p.add("docs/OWNER-QUEUE.md", r.line, "ST5", "FAIL", "row has no link in the Decision page column");
  }
}

// scripts/lib/disposition.ts
var clean2 = (c) => c.trim().replace(/^`+|`+$/g, "").replace(/^\.\//, "").replace(/#.*$/, "");
var none = (c) => c === "" || /^(-|\u2014|\u2013|n\/a|none)$/i.test(c);
function dispositionRows(text) {
  const lines = text.split(`
`);
  const cells = (l) => l.split("|").slice(1, -1).map((c) => c.trim());
  const hdrAt = (from) => lines.findIndex((l, i) => i >= from && /^\s*\|/.test(l) && ["source", "destination", "action"].every((k) => cells(l).some((c) => c.toLowerCase() === k)));
  const h = lines.findIndex((l) => /^#{1,6}\s.*disposition/i.test(l));
  const at2 = hdrAt(h < 0 ? 0 : h);
  if (at2 < 0)
    return null;
  const head2 = cells(lines[at2]).map((c) => c.toLowerCase());
  const col = (k) => head2.indexOf(k);
  const rows = [];
  for (let i = at2 + 2;i < lines.length && /^\s*\|/.test(lines[i]); i++) {
    const c = cells(lines[i]);
    rows.push({ source: clean2(c[col("source")] ?? ""), dest: clean2(c[col("destination")] ?? ""), action: (c[col("action")] ?? "").toLowerCase().replace(/[*`]/g, "").trim(), line: i + 1 });
  }
  return rows;
}
function checkDisposition(p, planRel) {
  const rows = dispositionRows(p.read(planRel));
  if (!rows)
    return false;
  const idxCells = p.read("docs/_archive/index.md").split(`
`).filter((l) => /^\s*\|/.test(l)).map((l) => l.split("|").slice(1, -1).map(clean2));
  const fail = (line, msg) => p.add(planRel, line, "M1", "FAIL", msg);
  const warn = (line, msg) => p.add(planRel, line, "M1", "WARN", msg);
  for (const r of rows) {
    const retire = /^(retire|archive)/.test(r.action);
    const label = r.source || "(no source)";
    if (retire) {
      if (none(r.dest) || !p.present(r.dest))
        fail(r.line, `${label}: ${r.action} row has no archive file at "${r.dest}"`);
      if (!idxCells.some((c) => c.includes(r.source) || r.dest !== "" && c.slice(1).includes(r.dest) && c.some((x) => x === r.source)))
        fail(r.line, `${label}: ${r.action} row has no row in docs/_archive/index.md`);
    } else if (none(r.dest) || !p.present(r.dest))
      fail(r.line, `${label}: destination "${r.dest}" is missing`);
    if (!none(r.dest) && p.dangling(r.dest))
      warn(r.line, `${label}: destination "${r.dest}": symlink target absent`);
    if (/^move/.test(r.action) && r.source && p.present(r.source))
      fail(r.line, `${label}: move row, but the source still exists`);
  }
  return true;
}
function dispositionAll(p) {
  for (const rel of p.walk("docs/slices").filter((f) => /\/plan\.md$/.test(f) && !/\/_/.test(f)))
    checkDisposition(p, rel);
}

// scripts/lib/agents.ts
var SHARED_ROLES = ["bookkeeper", "builder", "challenger", "debugger", "designer", "planner", "qa", "reviewer", "search"];
var SHARED_SKILLS = [
  "audit-instructions",
  "audit-memory",
  "audit-skills",
  "bookkeeping",
  "build-wave",
  "cold-start",
  "council",
  "deliver",
  "design-process",
  "fix-pass",
  "gates",
  "improve",
  "new-project",
  "review"
];
function sharedName(local, kind, specialists = new Set) {
  const n = local.toLowerCase();
  const i = n.indexOf("-");
  const shared = new Set(kind === "agent" ? SHARED_ROLES : SHARED_SKILLS);
  if (kind === "agent" && specialists.has(n) && !shared.has(n))
    return null;
  if (shared.has(n))
    return n;
  return i > 0 && shared.has(n.slice(i + 1)) ? n.slice(i + 1) : null;
}
function bodyLines(text) {
  const m = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
  const body = m ? text.slice(m[0].length) : text;
  if (body === "")
    return 0;
  const n = body.split(`
`).length;
  return body.endsWith(`
`) ? n - 1 : n;
}
function agentsAndSkills(p) {
  const profile = readDeclaration(p).profile;
  const declared = new Set(entries(p, "local-overrides").map((s) => s.toLowerCase()));
  const specialists = new Set(entries(p, "specialists").map((s) => s.toLowerCase()));
  const strict = profile === "standard" || profile === "full";
  const agents = p.walk(".claude/agents").filter((f) => /^\.claude\/agents\/[^/]+\.md$/.test(f) && !f.endsWith("/README.md"));
  const skills = p.walk(".claude/skills").filter((f) => /^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(f));
  const local = [
    ...agents.map((f) => ({ f, name: f.split("/")[2].replace(/\.md$/, ""), kind: "agent" })),
    ...skills.map((f) => ({ f, name: f.split("/")[2], kind: "skill" }))
  ];
  const wf = p.exists("docs/workflow.md") ? p.read("docs/workflow.md").split(`
`) : [];
  const at2 = wf.findIndex((l) => /^\s*(?:[-*]\s+)?specialists:/i.test(l)) + 1;
  for (const n of specialists)
    if (SHARED_ROLES.includes(n))
      p.add("docs/workflow.md", at2, "A1", strict ? "FAIL" : "WARN", `${n} is a shared role and cannot be declared under specialists:; declare a local copy under local-overrides: instead`);
  for (const { f, name, kind } of local) {
    const shared = sharedName(name, kind, specialists);
    const n = p.lines(f);
    if (shared && n > 40 && !declared.has(name.toLowerCase()))
      p.add(f, 41, "A1", strict ? "FAIL" : "WARN", `local ${kind} ${name} overrides the shared ${shared} and has ${n} lines, budget 40; move project rules to the references file docs/workflow.md names, or declare it under local-overrides: in docs/workflow.md`);
    if (!shared && kind === "agent" && n > 80)
      p.add(f, 81, "A2", "WARN", `specialist ${name} has ${n} lines, budget 80; move method detail to a references file it reads`);
    if (kind === "skill") {
      const b = bodyLines(p.read(f));
      if (b > 150)
        p.add(f, 1, "A3", "WARN", `skill body has ${b} lines, budget 150; move detail to references/`);
    }
  }
  if (strict)
    undeclared(p, agents, specialists, at2);
}
function undeclared(p, agents, specialists, at2) {
  const have = new Set;
  for (const f of agents) {
    const name = f.split("/")[2].replace(/\.md$/, "");
    have.add(name.toLowerCase());
    if (!specialists.has(name.toLowerCase()) && !sharedName(name, "agent"))
      p.add(f, 1, "A4", "WARN", `local agent ${name} is neither a declared specialist nor an override of a shared role; declare it under specialists: in docs/workflow.md`);
  }
  for (const n of specialists)
    if (!SHARED_ROLES.includes(n) && !have.has(n))
      p.add("docs/workflow.md", at2, "A4", "WARN", `${n} is declared under specialists: in docs/workflow.md, but .claude/agents/${n}.md does not exist`);
}

// scripts/lib/denylist.ts
import { readFileSync as readFileSync4 } from "fs";
function readDenyList(file) {
  return readFileSync4(file, "utf8").split(/\r?\n/).map((t, i) => ({ term: t.trim(), line: i + 1 })).filter((x) => x.term && !x.term.startsWith("#"));
}
function denyList(p, list) {
  const terms = list.map((x) => ({ ...x, re: wordRe([x.term]) }));
  if (!terms.length)
    return;
  for (const rel of repoFiles(p, "text").sort()) {
    p.read(rel).split(`
`).forEach((line, i) => {
      const hit = terms.find((x) => x.re.test(line));
      if (hit)
        p.add(rel, i + 1, "H9", "FAIL", `a term from line ${hit.line} of the deny-list file appears here; remove or reword it`);
    });
  }
}

// scripts/mandate-check.ts
if (process.argv.includes("--version")) {
  console.log(EMBEDDED_VERSION ?? readFileSync5(join5(import.meta.dir, "../VERSION"), "utf8").trim());
  process.exit(0);
}
var args = process.argv.slice(2);
var dl = args.indexOf("--deny-list");
var denyFile = dl >= 0 ? resolve(args.splice(dl, 2)[1] ?? "") : null;
var denyTerms = null;
if (denyFile) {
  try {
    if (!statSync5(denyFile).isFile())
      throw new Error;
    denyTerms = readDenyList(denyFile);
  } catch {
    console.error(`mandate-check: --deny-list needs a readable file: ${denyFile}`);
    process.exit(2);
  }
}
var root = resolve(args[0] ?? ".");
if (!existsSync4(root) || !statSync5(root).isDirectory()) {
  console.error(`mandate-check: project root not found or not a directory: ${root}
Usage: bun run scripts/mandate-check.ts [project-root] [--deny-list <file>]`);
  process.exit(2);
}
var p = new Project(root);
structure(p);
budgets(p);
entry(p);
state(p);
onehome(p);
technical(p);
dispositionAll(p);
agentsAndSkills(p);
hygiene(p);
if (denyTerms)
  denyList(p, denyTerms);
var rows = p.findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
console.log("| file | line | rule | spec | level | message |");
console.log("| --- | --- | --- | --- | --- | --- |");
for (const f of rows)
  console.log(`| ${f.file} | ${f.line} | ${f.rule} | HARNESS.md ${RULES[f.rule]} | ${f.level} | ${f.msg} |`);
var fails = rows.filter((f) => f.level === "FAIL").length;
console.log(`
${fails} FAIL, ${rows.length - fails} WARN`);
process.exit(fails ? 1 : 0);
