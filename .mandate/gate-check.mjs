#!/usr/bin/env bun
// @bun
// gate-check-version: 0.2.0

// scripts/gate-check.ts
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from "fs";
import { basename, dirname, isAbsolute, relative, resolve } from "path";
if (typeof Bun === "undefined") {
  console.error("gate-check: needs Bun (and git and bash); run it as `bun <path>/gate-check.mjs <ledger>` (see .mandate/RULES.md, section 7)");
  process.exit(5);
}
var STAMP = /^[0-9a-f]{7,40} \d{4}-\d{2}-\d{2}T[^ ]+ exit=\d+(?: target=[A-Za-z0-9._-]+)?$/;
var CHECK_TIMEOUT_MS = Number(process.env.GATE_CHECK_TIMEOUT_MS) || 120000;
var EXIT = { met: 0, unmet: 1, handEdit: 2, notRun: 3, dirty: 4, cannotRun: 5 };

class CannotRun extends Error {
}
function splitCells(line) {
  const cells = [];
  let cur = "";
  const t = line.trim();
  for (let i = 0;i < t.length; i++) {
    if (t[i] === "\\" && t[i + 1] === "|") {
      cur += "\\|";
      i++;
    } else if (t[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else
      cur += t[i];
  }
  cells.push(cur.trim());
  return cells.slice(1, t.endsWith("|") ? -1 : undefined);
}
function parseLedger(text) {
  const lines = text.split(`
`);
  const rows = [];
  let col = null;
  lines.forEach((line, index) => {
    if (!line.trimStart().startsWith("|"))
      return;
    const cells = splitCells(line);
    if (!col) {
      const at = (name) => cells.findIndex((c3) => c3.toUpperCase() === name);
      if (at("EVIDENCE") >= 0)
        col = { id: at("GATE"), check: at("CHECK"), expect: at("EXPECT"), evidence: at("EVIDENCE") };
      return;
    }
    if (cells.length === 0 || cells[0] === "" || /^:?-+:?$/.test(cells[0]))
      return;
    const c2 = col;
    while (cells.length <= Math.max(c2.id, c2.check, c2.expect, c2.evidence))
      cells.push("");
    rows.push({ index, cells, id: cells[c2.id], check: cells[c2.check], expect: cells[c2.expect], evidence: cells[c2.evidence] });
  });
  if (!col)
    throw new CannotRun("no header row with an EVIDENCE column");
  const c = col;
  if (c.id < 0 || c.check < 0 || c.expect < 0)
    throw new CannotRun("header must name Gate, CHECK, EXPECT and EVIDENCE");
  if (rows.length === 0)
    throw new CannotRun("no gate rows");
  return { lines, rows, col: c };
}
var unescape = (s) => s.replace(/\\\|/g, "|");
var stripTicks = (s) => {
  const m = s.match(/^`([\s\S]*)`$/);
  return m ? m[1] : s;
};
function git(cwd, ...args) {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  if (r.exitCode !== 0)
    throw new CannotRun(`git ${args.join(" ")} failed: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}
function judge(expect, code, output) {
  let exit = null, contains = false;
  for (const [, raw] of expect.matchAll(/\s*((?:output contains "[^"]*")|[^,]+)\s*(?:,|$)/g)) {
    const clause = raw.trim();
    const m = clause.match(/^exit (\d+)$/);
    const text = clause.match(/^output contains "([^"]*)"$/);
    if (m)
      exit = Number(m[1]);
    else if (text) {
      if (text[1].trim() === "")
        return `EXPECT 'output contains' needs a non-empty text`;
      contains = true;
      if (!output.includes(text[1]))
        return `output does not contain "${text[1]}"`;
    } else if (/^(0|zero) failed$/i.test(clause)) {
      if (/(^|\D)[1-9]\d* fail/i.test(output))
        return "output reports failures but EXPECT says 0 failed";
      if (!/(^|\D)0 fail/i.test(output))
        return "EXPECT says 0 failed but the output has no '0 fail' line";
    } else
      return `EXPECT clause not understood: "${clause}"`;
  }
  if (exit === null)
    return `EXPECT has no 'exit N' clause: "${expect}"`;
  if (exit !== 0 && !contains)
    return `EXPECT 'exit ${exit}' needs an 'output contains "..."' clause (a crash also exits non-zero)`;
  if (code !== exit)
    return `exit ${code}, expected ${exit}`;
  return null;
}
function firstCommand(cmd) {
  for (const w of cmd.trim().replace(/^[({!\s]+/, "").split(/\s+/))
    if (w && !/^[A-Za-z_]\w*=/.test(w))
      return w;
  return null;
}
function notRun(cmd, root, code) {
  const first = firstCommand(cmd);
  if (!first)
    return "CHECK is empty";
  const r = Bun.spawnSync(["bash", "-c", 'command -v -- "$1" >/dev/null', "_", first], { cwd: root });
  if (r.exitCode !== 0)
    return `command '${first}' not found`;
  if (code === null)
    return "killed by a signal or timed out";
  if (code === 126 || code === 127)
    return `exit ${code} (command not executable or not found)`;
  return null;
}
function setEvidence(ledger, row, evidence) {
  const cells = [...row.cells];
  cells[ledger.col.evidence] = evidence;
  ledger.lines[row.index] = `| ${cells.join(" | ")} |`.replace(/\|  \|/g, "| |");
}
function main() {
  const args = process.argv.slice(2);
  const t = args.indexOf("--target");
  const targetArg = t >= 0 ? args.splice(t, 2)[1] : undefined;
  if (t >= 0 && !targetArg)
    throw new CannotRun("--target needs a repository path");
  const arg = args[0];
  if (!arg)
    throw new CannotRun("usage: bun scripts/gate-check.ts <path/to/gates.md> [--target <repo>]");
  const path = resolve(arg);
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    throw new CannotRun(`cannot read ${path}`);
  }
  const ledger = parseLedger(text);
  const blank = ledger.rows.filter((r) => /output contains "\s*"/.test(r.expect));
  if (blank.length)
    throw new CannotRun(`malformed EXPECT in ${blank.map((r) => r.id).join(", ")}: 'output contains' needs a non-empty text`);
  const handEdits = ledger.rows.filter((r) => r.evidence !== "" && !STAMP.test(r.evidence));
  if (handEdits.length) {
    for (const r of handEdits)
      console.error(`gate-check: ${r.id} EVIDENCE has no commit stamp (hand edit): "${r.evidence}"`);
    return EXIT.handEdit;
  }
  const ledgerRoot = git(dirname(path), "rev-parse", "--show-toplevel").trim();
  const self = relative(realpathSync(ledgerRoot), realpathSync(path));
  if (Bun.spawnSync(["git", "cat-file", "-e", `HEAD:${self}`], { cwd: ledgerRoot }).exitCode !== 0) {
    console.error(`gate-check: refusing to stamp; ${self} is not committed (untracked or only staged)`);
    return EXIT.dirty;
  }
  let root = ledgerRoot, suffix = "", exempt = self;
  if (targetArg) {
    const tdir = resolve(targetArg);
    if (!existsSync(tdir) || !statSync(tdir).isDirectory())
      throw new CannotRun(`--target is not a directory: ${tdir}`);
    root = git(tdir, "rev-parse", "--show-toplevel").trim();
    if (realpathSync(root) !== realpathSync(tdir))
      throw new CannotRun(`--target must be the top level of a repository: ${tdir}`);
    const decl = ledger.lines.slice(0, ledger.rows[0].index).find((l) => /^Target:/.test(l))?.replace(/^Target:\s*/, "").trim();
    if (!decl)
      throw new CannotRun(`--target needs a "Target: <path relative to ${basename(ledgerRoot)}'s root>" line before the table`);
    if (isAbsolute(decl))
      throw new CannotRun(`the ledger's Target: ${decl} must be relative to the root of the ledger's repository (${basename(ledgerRoot)}), as the Stop hook reads it`);
    const declared = resolve(ledgerRoot, decl);
    if (!existsSync(declared) || realpathSync(declared) !== realpathSync(tdir))
      throw new CannotRun(`the ledger's Target: ${decl} is not the --target directory`);
    suffix = ` target=${basename(realpathSync(root))}`;
    if (realpathSync(root) !== realpathSync(ledgerRoot))
      exempt = null;
    if (!/^[A-Za-z0-9._-]+$/.test(suffix.slice(8)))
      throw new CannotRun(`target folder name "${basename(root)}" has characters a stamp cannot hold`);
  }
  const dirty = git(root, "status", "--porcelain").split(`
`).filter((l) => l && l.slice(3) !== exempt);
  if (dirty.length) {
    console.error(`gate-check: refusing to stamp; uncommitted changes${targetArg ? " in the target" : ""}:
${dirty.join(`
`)}`);
    return EXIT.dirty;
  }
  const commit = git(root, "rev-parse", "--short", "HEAD").trim();
  let unmet = 0, unrun = 0;
  for (const r of ledger.rows) {
    const cmd = unescape(stripTicks(r.check));
    const p = Bun.spawnSync(["bash", "-c", cmd], { cwd: root, timeout: CHECK_TIMEOUT_MS, stdin: "ignore" });
    const code = p.signalCode ? null : p.exitCode;
    const output = p.stdout.toString() + p.stderr.toString();
    const skipped = notRun(cmd, root, code);
    const problem = skipped ? `CHECK failed to run (${skipped}); not stamped` : judge(unescape(r.expect), code, output);
    if (problem) {
      if (skipped)
        unrun++;
      else
        unmet++;
      setEvidence(ledger, r, "");
      console.error(`gate-check: ${r.id} UNMET: ${problem}`);
    } else {
      setEvidence(ledger, r, `${commit} ${new Date().toISOString()} exit=${code}${suffix}`);
      console.log(`gate-check: ${r.id} met`);
    }
  }
  writeFileSync(path, ledger.lines.join(`
`));
  console.log(`gate-check: ${ledger.rows.length - unmet - unrun}/${ledger.rows.length} met at ${commit}`);
  return unrun ? EXIT.notRun : unmet ? EXIT.unmet : EXIT.met;
}
if (import.meta.main) {
  let code;
  try {
    code = main();
  } catch (e) {
    console.error(`gate-check: cannot run: ${e instanceof Error ? e.message : String(e)}`);
    code = EXIT.cannotRun;
  }
  process.exit(code);
}
export {
  splitCells,
  parseLedger,
  judge,
  firstCommand,
  STAMP,
  EXIT
};
