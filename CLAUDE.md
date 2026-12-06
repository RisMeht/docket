## Repo rules

- One folder: `~/Developer/docket`. No extra worktrees or copies.
- `main` = production (docketplanner.me). Changes only when I say "ship".
- `test` = test site (test.docketplanner.me) and where everything comes together.
- `ios-native` = iPhone app until it merges into `test`.
- Every task: commit first, check out the right base (`test` for web, `ios-native` for iPhone), create a short branch `web/<task>` or `ios/<task>`, merge it into the base when done, then delete it.
- Push to `test` after web work. Ship to `main` only when I say "ship".
- One chat at a time. Never create `claude/project-thread-*` branches for real work.

@AGENTS.md

## Working rules

- Read only relevant files. Use quiet commands and show only failing test output.
- No subagents unless I ask. At most one screenshot per changed screen.
- Don't watch PRs or enable auto-fix. Open a PR only when I ask.
- You may push and merge into `test` and `ios-native` without asking. Production (`main`) only when I say "ship".
- When a task ends: update HANDOFF.md, commit, push, then stop.
