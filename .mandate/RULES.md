<!-- mandate-rules-version: 0.2.0 -->
# The rules of Mandate 0.2.0, in one page

This page gives the rules of Mandate 0.2.0 to any agent working in this project, whether or not Mandate's plugin is loaded in its tool. Mandate is a set of rules, files and checks for building software with AI coding agents: it fixes where each fact lives, who decides what, and which checks must pass before work moves on.

The full text is HARNESS.md and FOUNDATIONS.md of Mandate 0.2.0, at tag v0.2.0 of Mandate's repository, `https://github.com/faeezmnoor/mandate` (the repository the plugin is installed from); this project does not hold them.
Where you can read them, they prevail over this page. Where you cannot, this page is the rule. This project's AGENTS.md and docs/workflow.md decide what is specific to this project; where they disagree with this page, this page prevails (HARNESS.md §10, "Precedence"). The scaffold copies this page from the plugin into `.mandate/RULES.md`, beside the lint (`.mandate/mandate-check.mjs`) and the gate script (`.mandate/gate-check.mjs`) of the same version; never edit it by hand. (HARNESS.md §10, "The rules page") A rule that ends with a section of HARNESS.md is stated there in full.

## 1. Words used here
- **Owner**: the person accountable for the product. The owner decides direction (scope, priorities, target users, pricing, anything published in the owner's name) and money, and approves work at the owner gates.
- **Orchestrator**: the session that plans and dispatches. It decides everything not kept for the owner and merges once the gates have passed.
- **Subagent**: an agent started fresh for one job, named by its role (section 3), returning a report in a fixed form.
- **Slice**: one change small enough to plan, build, review and merge in one pull request, kept in `docs/slices/<id>-<slug>/` while open, built on the slice branch `slice/<id>-<slug>`. Its records are closed on a close branch, `close/<id>-<slug>`.
- **Brief**: the slice's brief.md. It holds the restated goal and names the exact files and line ranges needed.
- **Gate**: a check that must pass before work moves on. A slice's gates live in its **gate ledger**, gates.md: for each gate a CHECK command, an EXPECT result and an EVIDENCE column.
- **Stamp**: what the gate script writes in EVIDENCE when a CHECK gives its EXPECT: the commit, the time and the exit code. Only the gate script writes a stamp.
- **Owner gate**: a point where work stops for the owner's approval: the plan of a large piece of work, a design, a release.
- **Owner item**: anything only the owner can do or decide. **Decision brief**: one decision put to the owner as a proposed decision record.
- **Irreversible action**: a production deploy, a data migration, a run billed to a paid account, or publishing anything outside the repository. Each project lists its own in docs/workflow.md.
- **Pre-flight check**: the go or no-go check the challenger runs before an irreversible action, returning PROCEED or STOP.
- **Review lane**: one concern of a review (correctness; security and privacy; performance and accessibility; design; words). A reviewer covers one review lane per dispatch.
- **Seeded defect**: a fault put in on purpose, in a scratch copy, to prove a gate or test fails on it.
- **Profile**: Minimal, Standard or Full, the set of files and stages a project carries. **Model tier**: A (strongest model), B (mid model) or C (small model).
- **Routine change**: a slice that a revert undoes, that adds no dependency and changes nothing a user sees.
- **Significant decision**: a plan spanning several slices, a technology or vendor choice, a decision hard to reverse, or anything the owner will be asked to rule on.
- **Read-first chain**: the files every session reads first, in this order: AGENTS.md, CLAUDE.md, STATE.md, docs/README.md, the current slice's brief, and any rule file under `.claude/rules/` with no `paths:` filter; together at most 600 lines. Read them before any work, and nothing else unless the brief cites it (HARNESS.md §2, "Read-first chain").

## 2. Stages, and what each profile changes
Work moves through seven stages, in this order: INTAKE, PLAN, BUILD, REVIEW, VERIFY, SHIP, CLOSE. Each stage has a gate before the next:
the owner confirms the goal (INTAKE); a council and an owner gate for large or hard-to-reverse plans (PLAN); the full verification command passes (BUILD); an independent verdict whose seeded defects are caught (REVIEW); rendered or runtime evidence (VERIFY); CI green on the exact commit, a pre-flight check before anything irreversible and the owner's approval of a release (SHIP); STATE.md verified against the merged commit (CLOSE). The profile decides how many roles and stages run; the order is fixed. (FOUNDATIONS.md §4)
- At the Minimal profile one session runs every stage itself, merges through a pull request with green CI, and dispatches a reviewer only for tier A work. There is no slice folder: the work runs on a branch `fix/<slug>` or `feat/<slug>`, never `slice/…`, and its pull request description holds the intake items, gates, decisions and verdict lines. (HARNESS.md §10, "Work at the Minimal profile")
- At the Standard profile the orchestrator stays on one model for the session and dispatches fresh subagents in turn: the planner, the designer for screens when docs/README.md declares `UI: yes`, one builder, the reviewers in parallel with one review lane each, one combined fix round by a fresh builder (two rounds at most), and the bookkeeper. (HARNESS.md §10, "Work at the Standard profile")
- At the Full profile it also dispatches the qa role at VERIFY. (HARNESS.md §10, "Work at the Full profile")
- The project declares its profile and Mandate version on the declaration line of docs/README.md (Minimal: the AGENTS.md header); a profile changes only by a decision record. (HARNESS.md §3, "Declaration")

## 3. Roles and independence
- The roles: the planner (tier A) writes the plan; the builder (tier B, or A when the brief says so) builds one slice test-first on one branch; the reviewer reviews one review lane; the challenger (tier A) runs the pre-flight check; qa checks behaviour at runtime; the designer makes tokens, mock-ups and components; the debugger finds a root cause first; the bookkeeper (tier C) keeps the records at INTAKE and CLOSE; search makes read-only lookups. Each dispatch starts a fresh context for one job and returns its role's fixed report. (HARNESS.md §10, "Shared roles")
- A builder never issues the verdict that accepts its own work, and a reviewer never runs on a weaker model tier than the builder it reviews. (HARNESS.md §10, "Independent verdict")
- One writer works on a branch at a time; only reads and reviews run in parallel. (HARNESS.md §10, "One writer per branch")
- Each report puts the verdict first, stays under 300 words, and tags each fact verified or inferred. (HARNESS.md §10, "Reports")
- A status is stated from an observation made in the same session and quoted, or reported as unknown; command output is read by its pass and fail counts or its exit code. (HARNESS.md §10, "Status claims")
- Resume an agent only within five minutes of its last turn; otherwise dispatch a fresh one with the brief and the findings so far. (HARNESS.md §10, "Resuming an agent")

## 4. Who decides what
| Decided by | What |
| --- | --- |
| The owner | direction and money; approval at the owner gates (a large plan, a design, a release); every finding or decision brief put to the owner |
| A council, then the decider | each significant decision, before it is made; the owner rules where it is the owner's to rule |
| The orchestrator | everything else: the slice id, the model tier, the rulings on open questions, merging once the gates pass |
- The orchestrator records each decision it makes itself, with the reason and how to reverse it, in the slice's notes.md under "Orchestrator decisions" (Minimal: the pull request description) or a decision record, and reports it to the owner afterwards. (HARNESS.md §10, "Orchestrator decisions")
- A question about direction or money goes to the owner as one decision brief: a decision record copied from docs/decisions/_brief.md with `status: proposed`, holding the context, the options with the trade-offs of each, a recommendation, the council's recommendation and strongest dissent, the date an answer is needed by and what happens if none comes; at Minimal, write the same parts in that order in the pull request description. When the owner rules, the record (at Minimal, the description) becomes accepted or rejected and is marked "ruled by owner". (HARNESS.md §6, "Decision briefs")
- A decision brief declares `waits-on: the owner (OQ-NN)`. Until the owner rules, the work it blocks waits; when its answer date passes, the next report to the owner says so; never decide it yourself. (HARNESS.md §6, "No answer")
- A council is convened for each significant decision and for no other decision, at every profile. Without the plugin, a council is three fresh sessions each given the question alone, reasoning independently by different methods, one of them arguing against the emerging view; a chair writes the recommendation and the strongest dissent into the decision brief. (HARNESS.md §10, "Council")
- Advisors who read the same material count as one opinion; where independence matters, give each a different body of evidence. (HARNESS.md §10, "Council independence")
- Each owner item in docs/OWNER-QUEUE.md has an id, a title, why only the owner can act, what it blocks, the exact action, a relative link to its decision brief and the date raised; a task a tool can do is not an owner item. (HARNESS.md §6, "Owner items")
- A ruled item leaves the queue on the day of the ruling, its row deleted, not struck through. (HARNESS.md §6, "Ruled items")
- Before money is spent on a paid service or a large run, try the method on a small sample and record the result in notes.md. (HARNESS.md §10, "Small sample first")

## 5. Intake: the first step of every piece of work
At the Standard and Full profiles the orchestrator does these steps in order. (HARNESS.md §10, "Intake")
1. Read docs/workflow.md and STATE.md; answer what the code, the records and research can answer; choose the work type (fix, feature, epic, design, incident, content, harness) and the model tier, with its reason.
2. Choose the slice id. In a new project, while `docs/slices/001-<slug>/brief.md` is still the brief the scaffold wrote, the first piece of work is slice 001; while slice 001 is open on its branch, every later piece of work takes the next free number, counted as below.
   Otherwise the id is the issue tracker's id when docs/workflow.md names a tracker (the orchestrator creates the issue first), else the next three-digit number after every id in docs/slices/, docs/records/slices/ and the branches whose names end in `slice/<id>-<slug>` that `git branch --all` lists after `git fetch`. A child of an epic is `<epic-id>.<n>-<slug>`.
3. Create the branch `slice/<id>-<slug>` in a new worktree, anywhere (for example `../<repo>-<id>`); the orchestrator's own session stays on the default branch, and each later dispatch names the worktree and branch. In that worktree, copy docs/slices/_template/brief.md to `docs/slices/<id>-<slug>/brief.md`, or for slice 001 fill the brief the scaffold wrote.
4. In the worktree, write the title, the line `Status: INTAKE` under it, and the Intake section: the Tier line with its reason, the restated goal, the assumptions, the scope in and out, and the definition of done. Commit on the slice branch.
5. Ask the owner to confirm the goal and the definition of done, and record the reply on the Goal line, committed on the slice branch; a routine change needs no confirmation. (HARNESS.md §10, "Owner confirmation")
6. Dispatch the bookkeeper (`Tier: C`, citing `docs/slices/<id>-<slug>/brief.md`). It commits the Now row of docs/roadmap.md on the slice branch, in the worktree; the row reaches the default branch with the slice's pull request, and CLOSE moves it out. It links the tracker issue where there is one.
7. Set `Status: PLAN` and dispatch the planner (`Tier: A`, citing the same path).
- Cite a brief as `docs/slices/<id>-<slug>/brief.md`, relative: the dispatch guard looks for it in the session's folder and in every other worktree of the session's repository, and passes the first filled copy. An absolute path also works. A brief that is still the template (its folder starts with `_`, or its title line or its goal is still the template's own) or that holds nothing beyond its title and Status line is refused.
- The orchestrator assigns the model tier at intake by risk and records it with its reason on the brief's Tier line; every dispatch repeats it. The planner may propose a higher tier, never a lower one, and a tier B agent that meets tier A work stops and reports `HALTED: tier A work`. (HARNESS.md §10, "Assigning a tier")
- Tier A serves security, privacy, money, migrations, access rules, the core path (docs/workflow.md, "Core path"), public claims and their reviews, the planner and the challenger; tier B serves screens, wiring of copy, tests, refactors, documents and design reviews; tier C serves bookkeeping, search and watching CI. (HARNESS.md §10, "Tier by risk")
- For a new feature, an epic or anything hard to reverse, interview the owner one question at a time, each with a recommended answer. (HARNESS.md §10, "Structured interview")
- The line under the brief's title names the stage: `Status: INTAKE`, then PLAN, BUILD, REVIEW, VERIFY and SHIP, and `Status: CLOSED`, set by the bookkeeper at CLOSE.
- Every dispatch carries a tier and, unless read-only, a brief: the role, the tier and its reason, the branch, what to read with line ranges, what to do and not do, the stop condition, the gates and the report form. (HARNESS.md §10, "Dispatch")

## 6. Planning
- The planner completes brief.md after the Intake section, adding the open questions first, each with a recommended answer; then writes spec.md, plan.md, tasks.md and gates.md. The orchestrator rules each open question before a builder starts. A builder may add gates before it writes code and never removes or weakens one. (HARNESS.md §7, "Planning order")
- A slice has five files (brief.md, spec.md, plan.md, tasks.md, notes.md) plus gates.md, and nothing else is read to build it. (HARNESS.md §7, "Slices")
- An epic is one note, `docs/slices/<epic-id>-<slug>/epic.md`: the goal, the exit bar, the child slices by id and the decisions it depends on; its children are slice folders `<epic-id>.<n>-<slug>`. (HARNESS.md §7, "Epics")
- Diagrams are Mermaid only, with at most 25 nodes, 8 participants or 12 states. (HARNESS.md §7, "Visualisation")

## 7. The gate ledger and the gate script
- gates.md is written before any code: a table with the columns Gate, CHECK, EXPECT and EVIDENCE, copied from docs/slices/_template/gates.md. Each gate has a runnable CHECK, a decisive EXPECT (one that fails when the command fails or cannot run) and an empty EVIDENCE entry; only the gate script fills EVIDENCE. (FOUNDATIONS.md §2, "Gate ledger" and "Stamp")
- EXPECT is a list of clauses separated by commas: `exit N` (required), `output contains "TEXT"`, `0 failed` or `zero failed`. The `0 failed` clause needs "0 fail" in the output and no non-zero number followed by "fail". A non-zero `exit N` needs an `output contains` clause, because a crash also exits non-zero. Any other clause is not understood and the gate is unmet. (gate-check, `.mandate/gate-check.mjs`)
- Run `bun .mandate/gate-check.mjs docs/slices/<id>-<slug>/gates.md` from the slice's worktree (or pass the ledger's path inside that worktree). With `--target <repo>` the CHECKs run in another repository, which the ledger names on a `Target:` line before the table. It needs Bun, git and bash, a committed ledger and a clean tree.
- It exits 0 when every gate is met and stamped; 1 when a gate is unmet; 2 when an EVIDENCE entry was edited by hand (nothing runs); 3 when a CHECK could not run (not stamped); 4 when the tree or the ledger has uncommitted changes (nothing stamped); 5 when it cannot run at all.
- A gate is met when its EVIDENCE holds a stamp naming HEAD or a commit in its history. Re-stamp every gate at the final commit, because an earlier stamp does not cover later changes. Prove each new check by seeding the defect it catches and watching it fail. (FOUNDATIONS.md §2, "Stamp" and "Seeded defect")
- The last gates of a slice are always: the full verification command of AGENTS.md section 2 exits 0 at the final commit, and each review file holds its one `VERDICT:` line. (FOUNDATIONS.md §6, T5.4)

## 8. Review
- Reviewers are dispatched in parallel, one review lane each, by an agent that did not build the work. Each seeds at least six defects one at a time in a scratch copy and reports which were caught, lists code to delete, and writes `docs/records/reviews/<id>-<slug>-<review-lane>.md` with its findings (severity, how to reproduce, the fix) and exactly one line `VERDICT: APPROVE` or `VERDICT: BLOCK`. One combined fix round by a fresh builder follows; two rounds at most. (FOUNDATIONS.md §4)
- A reviewer commits nothing: the orchestrator copies its verdict line into notes.md (Minimal: the pull request description).
- A design is judged only on rendered screenshots at the declared viewports, in every state, taken after a cleared-cache restart of the bundler. (HARNESS.md §9, "Evidence rules")
- Every screen meets WCAG AA contrast, 44-point touch targets, visible focus, a label on every control, reduced motion and resizable text; no decision replaces these. (HARNESS.md §9, "Accessibility minimums")

## 9. Ship, and irreversible actions
- Merge only when CI has passed on that exact commit. (HARNESS.md §10, "Merging")
- At every profile the challenger returns PROCEED before each irreversible action; at the Minimal profile the single session dispatches it as a separate subagent. The orchestrator copies its verdict line into notes.md under "Pre-flight and owner gates" (Minimal: the pull request description). (HARNESS.md §10, "Pre-flight check")
- At every profile a release is an owner gate: stop at SHIP until the owner approves it, and the challenger returns PROCEED before it. (HARNESS.md §10, "Release approval")
- The project's .claude/settings.json denies what no agent does (a forced push, deleting the repository or changing who can see it, merging past required checks, skipping hooks, editing these settings) and asks before each release action (pushing the default branch or tags, publishing a package, creating a release). The owner approves that prompt; put the action to it only after the challenger's PROCEED, and never change a rule to get past one. When a rule refuses a command, do not write it another way: stop that action and report it to the owner. (HARNESS.md §10, "A project's settings")
- Every project runs a CI job named `mandate-check` with full history (`fetch-depth: 0`), running `.mandate/mandate-check.mjs`. (HARNESS.md §11, "The mandate-check job")
- Branch protection requires a pull request before merging and the mandate-check job and the project's verification job on the exact head commit, with no bypassing. (HARNESS.md §11, "Branch protection")
- Briefs, ledgers and every committed document use relative paths or the `$MANDATE_DIR` placeholder, never an absolute home path. (HARNESS.md §2, "Paths in committed files")

## 10. Close, and the state files
- After the merge, the bookkeeper runs CLOSE on `close/<id>-<slug>` and lands it in its own pull request: drain docs/inbox.md; rewrite STATE.md; append docs/records/measurements.csv; update docs/OWNER-QUEUE.md; move the slice out of the roadmap's Now; add a CHANGELOG.md entry; run the generators where the plugin is present; set the brief's line to `Status: CLOSED`, move the slice folder to docs/records/slices/ and set its files' headers to `layer: records · status: record`; write the verified line last; run the lint to 0 FAIL; remove the worktree. (HARNESS.md §6, "When STATE.md is written")
- STATE.md holds, in order: the verified line, Now, Next, Blocked, Direction in force, Owner items and Measurements. (HARNESS.md §6, "STATE.md sections")
- The verified line is `verified: <date> at <commit> by <evidence>`, and the commit is `git merge-base origin/<default> HEAD`, never the branch head. (HARNESS.md §6, "Verified line")
- At the Standard and Full profiles the Owner items section is one line that names docs/OWNER-QUEUE.md: how many items are open and the most urgent, or "none open in docs/OWNER-QUEUE.md". docs/OWNER-QUEUE.md is the only page that addresses the owner, open items only, most urgent first. (HARNESS.md §6, "docs/OWNER-QUEUE.md")
- docs/roadmap.md lists Now, Next and Later by id, one line each with what the item waits on, and one line of direction, with no status prose. (HARNESS.md §6, "docs/roadmap.md")
- The inbox is drained into a slice, a lesson, a decision, an owner item or the archive at every CLOSE, and is empty on the CLOSE commit. (HARNESS.md §11, "Inbox")
- Each fact lives in one layer and one file, and other files cite it by path. (HARNESS.md §1, "Single source of truth")
- A project keeps no backlog file: parked work is an issue in the tracker or a Later line of the roadmap. (HARNESS.md §6, "No backlog file")
- Handover between sessions, agents and AI models is not a separate step: STATE.md is rewritten at each CLOSE and the next one starts from the read-first chain. (HARNESS.md §6, "Handover")
- The cold-start test gives a fresh agent only the read-first chain, on two model tiers, at adoption and monthly; it must say what is live, next and waiting on the owner. (HARNESS.md §6, "Cold-start test")
- A decision record is docs/decisions/NNNN-slug.md in MADR format (Markdown Architectural Decision Records), one decision per file, with its status (proposed, accepted, rejected, deprecated or superseded), date and decision-makers in the frontmatter. (HARNESS.md §8, "Decision records")
- Decision numbers run in sequence and are never reused; an accepted record is never edited, and a later record supersedes it. The decision index in docs/README.md, under `<!-- gen-decision-index -->`, is generated; without the plugin's generator, write the row by hand, `| <no.> | <title> | <status> | <date> |`, newest date first, then highest number. (HARNESS.md §8, "Decision numbering")
- A lesson in docs/lessons.md holds its id L-NN, the date, what happened, the cost, the rule and where the rule now lives; every AGENTS.md section 6 rule links to a lesson or a decision. (HARNESS.md §11, "Lessons")
- An archived file moves to `docs/_archive/<yyyy-mm>/<original path>` with a row in docs/_archive/index.md; it is never deleted. (HARNESS.md §11, "Archiving a file")

## 11. What only Claude Code enforces
- With the plugin, four hooks run in a Claude Code session; the fourth, at session start, tells the agent when `.mandate/` is older than the plugin, and the agent tells the owner. block-dangerous-git refuses destructive git and shell commands (force-push, `reset --hard`, `rm -rf`, `git add -A` and the like); the dispatch guard refuses a dispatch without a tier marker, or without the path of an existing, filled brief unless it is a read-only dispatch (below). (HARNESS.md §10, "Shared hooks")
- The Stop hook refuses to let the agent finish its response on a slice branch while a gate is unmet, on a close branch without a committed STATE.md change, and on a detached HEAD holding commits not on the default branch. (HARNESS.md §11, "The Stop hook")
- The deny and ask rules in .claude/settings.json are applied by Claude Code, and the roles run as subagents need Claude Code with the plugin.
- Without them nothing refuses for you, so do by hand what each would have done: never run a command AGENTS.md section 4 forbids; start each role's work only with a Tier line and a filled brief (a read-only role: see the next line); run no action docs/workflow.md lists as irreversible until the challenger has returned PROCEED; and run each role as a fresh session given only its brief, so that no session reviews work it built.
- A read-only role (reviewer, challenger, qa or search) with no open slice, such as the cold-start test or a harness audit, starts from a Tier line and the first line `Brief: none (read-only)` instead of a brief. (HARNESS.md §10, "Read-only dispatches")
- Before you end work, meet the Stop hook's checks: on a slice branch, run the gate script and leave no gate unmet; on a close branch, commit the STATE.md change; on a detached HEAD, keep no commit the default branch lacks.
- Without Bun, neither the lint nor the gate script runs here: CI still runs the lint on every pull request, and no gate ledger can be stamped.

## 12. Lint rules
The lint is one command, `bun .mandate/mandate-check.mjs .`, run from the project root. It prints each finding with its file, line, rule id and FAIL or WARN, and exits 1 on any FAIL. (HARNESS.md §11, "One command")
- Structure: S1 required files for the profile and the UI and DB flags; S2 no retired path; S3 a valid header comment; S4 the layer matches the file's place; S5 the declared version within one minor of the plugin; S6 the declaration line parses; S7 docs/README.md and the AGENTS.md header agree; S8 a profile is declared; S9 the vendored files in `.mandate/`: the lint bundle within one minor of the declared version, this page and the gate script present and of the bundle's version, and AGENTS.md pointing to this page (a warning).
- Budgets: B1 the file map's line budgets; B2 the AGENTS.md header within 3 lines; B3 STATE.md's section budgets; B4 rule files without a filter at most 50 lines together; B5 the read-first chain within 600 lines; B6 the product brief and architecture overview sections; B7 no unclosed code fence; B8 no read-first line over 600 characters; B9 the read-first chain within 6,000 words.
- Entry file: E1 AGENTS.md's eight numbered sections in order; E2 its required sections not empty; E3 no term only Claude Code understands in AGENTS.md; E4 CLAUDE.md starts with `@AGENTS.md`; E5 a nested AGENTS.md only in a package folder, within 40 lines; E6 AGENTS.md section 2 holds one full verification command.
- State: ST1 the verified line parses; ST2 its commit within 20 commits of the default branch; ST3 its date within 14 days of HEAD; ST4 the Owner items lines name docs/OWNER-QUEUE.md, and their number matches the queue's rows (a warning); ST5 every owner-queue row links its decision page and none is struck through; ST6 the inbox is empty on a CLOSE commit; ST7 the harness-audit line is present and not past due.
- Single source of truth: O1 no second status section; O2 no status prose in the roadmap; O3 no verdict or council text in a spec or plan.
- Technical: K1 decision frontmatter valid, decided by roles; K2 no decision proposed over 30 days; K3 the decision index matches docs/decisions/; K4 a generated document carries its source and commit; K5 a runbook has its six sections.
- Agents and skills: A1 no oversized local copy of a shared role or skill; A2 a specialist within 80 lines; A3 a local skill body within 150 lines; A4 every local agent declared and every declared specialist present (a warning).
- Hygiene: H1 no absolute home path; H2 no dead relative link; H3 records carry a valid header; H4 no e-mail address; H5 no secret-shaped value; H6 no owner name in a public repository; H7 archive files indexed; H8 no phone number; H9 no term from a deny-list given with `--deny-list`; H10 no template placeholder left unfilled.
- Disposition: M1 a migration's disposition table matches the tree.
- Every file under docs/ opens with `<!-- layer: state|knowledge|records · status: living|frozen|record|archived · verified: YYYY-MM-DD -->`. (HARNESS.md §11, "Header line")
- Each finding names a section of HARNESS.md; this page gives the rule behind each id.

## 13. Not on this page
The file map with every budget, the design documents, the generators, migration onto Mandate and the harness audits are in HARNESS.md sections 2, 8, 9, 11 and 12. The full text sets no size for a "large" plan. The exact forms each hook refuses are in its script, in the plugin's scripts/hooks/.
