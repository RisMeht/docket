# Docket cleanup plan (read-only audit, 2026-12-06)

> **Done 2026-12-06.** This is a snapshot from before the cleanup, so its folder and branch names are as they were then. Since then `docket-usability` has been removed and `redesign` renamed to `test`. The current setup is under "Repo layout" in HANDOFF.md.

Nothing was deleted, moved, pushed or merged to produce this. Every command in section 5 is a proposal only.

Remote: `origin = https://github.com/RisMeht/docket.git`. Default branch: `main`. Staging line: `redesign`.

---

## 1. Folders

`git worktree list` shows exactly two worktrees:

| Path | Branch |
|---|---|
| `~/Developer/docket` | `redesign` (506e725) |
| `~/Developer/docket-usability` | `ios-native` (d4c355d) |

`docket-usability/.git` is a 4 KB file pointing into `~/Developer/docket/.git`. So **`docket` holds the one real repository** and `docket-usability` is a linked worktree of it. They share all branches, history and the stash.

| Folder | What it is | Tied to | Uncommitted / unpushed | Size | Use it? |
|---|---|---|---|---|---|
| `~/Developer/docket-usability` | Linked worktree, the iOS-native + website work | `ios-native` = `origin/ios-native` | No unpushed commits. Only untracked tool folders (`.claude/skills/*`, `.codex`, `.github/{agents,hooks,skills}`) | 5.8 GB (`.next` 1.5G, `node_modules` 1.0G, `mobile/` 1.4G, `.next-verify` 1.2G, `.next-build` 422M) | **Yes, this is your working folder** |
| `~/Developer/docket` | Main checkout, holds `.git` (443 MB) | `redesign`, **behind origin/redesign by 29 commits**, 0 ahead | 2 tracked files deleted and uncommitted (`.claude/skills/frontend-design/{SKILL.md,LICENSE.txt}`). Stash `stash@{0}` (WIP on `staging`, shared with all worktrees) | 11 GB (`.next` **6.4G**, `.taste-skill` 416M, `node_modules` 1.0G) | Keep as the repo home, don't develop in it. Its stale `redesign` is a trap |
| `~/Developer/docket-git-backup` | A copy of `.git` (HEAD=redesign, packed-refs 5 Dec) with 3 stale `worktrees/` entries (`docket-cloud`, `docket-web`, `docket-usability`) pointing at folders that don't exist or are the live one | Old backup | n/a | 444 MB | **No.** Pure backup. It is not a registered worktree. Keep until the cleanup is done, then delete |
| `~/Desktop/docket-redesign-mac` | Light/dark screenshots + `checkoff.mp4` | none | n/a | 18 MB | Reference images only. Move into `docs/` or delete |
| `~/Docket-slide-canva`, `~/Docket-display-slide.jpg`, `~/Docket-poster-letter.pdf` | Marketing slide/poster assets | none | n/a | 3.9 MB | Marketing, keep (not code) |
| `~/Movies/Docket Export` | Promo video + one `.sb-` temp file (interrupted save) | none | n/a | 276 MB | Keep the mp4. Delete the `.sb-…` temp |
| `~/Downloads/Docket.jpg`, `my-docket-week.png` | Loose images | none | n/a | small | Ignore |
| `~/Developer/rishaan-site/work/docketplanner` | Unrelated (a different "Docket Planner" site inspected for a portfolio) | none | n/a | small | Not yours. Ignore |
| `~/Developer/WasteSorterApp`, `WasteSorterApp-web` | Not Docket | | | | Out of scope |
| `~/Applications/Chrome Apps.localized/Docket*.app` | Chrome PWA shortcuts | | | | Ignore |

No Expo build exists outside the repo. The Expo project is the `mobile/` folder inside `docket-usability` (see section 3).

---

## 2. Branches and PRs

Method note: PRs here are merged with merge commits **and** rebuilt branches, so "ahead of redesign" counts are not a reliable "unmerged" signal. I used the GitHub PR state as the real evidence. Where a branch has no PR in the latest 40, I could not prove it and marked it UNSURE.

### Open PRs (all 3 are against `redesign`, all from 5 Dec)

| PR | Branch | Purpose | Verdict |
|---|---|---|---|
| #128 | `claude/project-thread-owcmb6` | Phone app redesign (Expo screens) | **KEEP**. Open, unmerged |
| #129 | `claude/project-thread-in6dgu` | Native iOS app redesign (Liquid Glass, Rewards, Shop). Mergeable | **KEEP / ASK**. This is the native app |
| #130 | `claude/project-thread-in6dgu-web` | Website visual refresh | **KEEP**. Open. Already merged into your local `ios-native` ("Merge website visual refresh") |

### Unmerged or unproven work

| Branch | Last commit | Purpose | Verdict |
|---|---|---|---|
| `origin/claude/project-thread-a434qq` | 2026-12-05 | **WIP Terms/Privacy acceptance flow**, "not finished, not merged". 13 files in `src` differ from redesign. Single commit on top of redesign, no PR | **KEEP / ASK**. Only copy of that work |
| `ios-native` / `origin/ios-native` | 2026-12-06 | Your current native work, 40 commits ahead of redesign | **KEEP** |
| `origin/claude/app-redesign-mac` and local `claude/project-thread-in6dgu` | 2026-12-05 | Same tip as #129's line (local copy of in6dgu). `app-redesign-mac` = same as `claude/project-thread-in6dgu` handoff commit | KEEP until #129 is merged, then ARCHIVE |
| local `app-build` | 2026-12-05 | "Keep PR 128 as the base; record the earlier Mac redesign in history". 113 ahead of main, 13 of redesign. Local only? (no `origin/app-build`) | **UNSURE / ASK**. May hold work that exists nowhere else |
| local `claude/project-thread-in6dgu-web` | 2026-12-05 | Local copy of #130 | KEEP until #130 merges |
| `docket-rethink`, `to-redesign`, `backup/local-nov28`, `redesign-work`, `docket-rebuild`, `usability-pass`, `editions-preview` (local) | Oct–Nov | Old rethink/redesign iterations | UNSURE. `docket-rebuild` is fully merged (0/0). `redesign-work` is 1 commit ahead of main and 0 of redesign (merged into redesign) → ARCHIVE. The rest still show commits not in redesign: confirm with `git log origin/redesign..<branch>` before deleting |
| `origin/claude/project-thread-{0p7l7s, 0p7l7s-past, 2soifq, 39ep3w, 4hdf0o, 52s213, 700zo8, 8woe6r, 97haqw, b6mzx5, ehhg0h, fosdpp, ivrnil, kqfufu, n01n8l, q7x33s, qs8q7b, svk6i2, uj5zqz, uvehn7, v0o3jo, weuycs}` | 29 Nov – 1 Dec | Older feature threads (Grades, motion, glows, Christmas Eve, feedback overhaul, DB sleep, etc.). No PR in the last 40 | UNSURE, most probably shipped through the big redesign merges. Verify with `gh pr list --state all --head <name>` per branch before deleting |
| `origin/claude/avatar-eval-assets` | 2026-11-30 | Avatar evaluation renders (Micah / Open Peeps) | UNSURE (reference assets, not product code) |
| `origin/claude/admin-access-prod` | 2026-11-29 | Gave a test account admin dashboard on prod | UNSURE. Worth a look: it is access-related |
| `origin/claude/wizardly-gauss-f135ez` | 2026-10-07 | "Chyve landing page", a different product | UNSURE. Probably not Docket |
| `origin/editions-preview`, local `editions-preview` | 2026-10-22 | Editions redesign private preview | UNSURE (1 commit each) |

### Safe to archive (PR merged, per GitHub)

Remote: `claude/ship-app-google-signin` (#127), `ship-sheets-3-6-3` (#124), `ship-mobile-3-6` (#114), `ship-priority-colors` (#102), `invite-changelog-1796441802` (#122), `invite-note-365-1796442066` (#125), `invite-prompt-1796441662` (#119), `project-thread-fjp69i` (#120), `fjp69i-main` (#121), `f24pd9` (#123, #113), `2o2e09` (#117, #118), `al6kii` (#115), `al6kii-prod` (#116), `zrkvnd` (#111), `zrkvnd-main` (#112), `zi4eqo` (#109), `guide-ideas-main` (#110), `j37j49` (#103/105/107/108), `drisi9` (#101), `e461v8` (#94/96), `r3w4vq` (#97/98), `qbut2t` (#92–100), `dvrmei`, `m66x65`, `canvas-relink-animation-ajxpb0` (0/0), `happy-cori-58ioj6` (0/0).

Not to be archived even though merged: **`claude/project-thread-owcmb6`** (still carries open #128).

Fully merged local branches (0 ahead of both main and redesign): `docket-rebuild`, `main` (stale Oct 2, **local main is old**: `origin/main` is 45 commits ahead), `staging`, `test`, plus `origin/staging`. `staging` has a **stash** attached to it.

Long-lived keepers: `main` (production), `redesign` (test/staging), `ios-native`.

Also: `ship` (local, 2026-11-25) is merged into main (0 ahead) → ARCHIVE.

---

## 3. Repo junk in `docket-usability`

| Item | What | Size | Tracked? | Verdict |
|---|---|---|---|---|
| `.next-verify/` | Leftover Next build output | 1.2 GB | ignored (local exclude only) | **DELETE**, and add to `.gitignore` |
| `.next-build/` | Build output | 422 MB | ignored | DELETE (regenerates) |
| `.next/` | Dev cache | 1.5 GB | ignored | DELETE when disk-pressed (regenerates) |
| `mobile/ios/` | Expo prebuild native project | 674 MB | ignored (by `mobile/.gitignore`) | DELETE (regenerates with `expo prebuild`) |
| `mobile/node_modules/` | Expo deps | 785 MB | ignored | DELETE if you stop using Expo |
| `mobile/` (127 tracked files, src 1 MB, assets 3 MB) | Expo/React Native app. Superseded by the SwiftUI app in `ios/` + `native/` on this branch | 1.4 GB total | tracked | UNSURE. Open PR #128 still builds on it. Don't remove source until #128 is decided |
| `docs/screenshots/ios-native/` | 20 PNGs of the native app, up to 2.8 MB each | 23 MB | tracked | ARCHIVE. They bloat history. Keep 3–4, drop the rest |
| `docs/*-QA.md` | 17 per-feature QA notes (CALM-MOTION-QA, RETINA-LANDING-QA, …) | small | tracked | ARCHIVE into `docs/archive/` |
| `docs/` others (AI-ROUTING, APP_PARITY, CANVAS-*, DESIGN-SYSTEM, DESIGN_BRIEF, PROJECT_STATUS, WEB_PORT, EMAIL-TO-NUEVA-TECH) | Real reference docs | | tracked | KEEP (EMAIL-TO-NUEVA-TECH is a one-off, archive) |
| `ANNOUNCEMENT-docket-2.md` | Old announcement draft, in the repo root, ignored by exclude rule | small | untracked/ignored | ARCHIVE or delete |
| `HANDOFF.md` | One handoff, tracked. No duplicate found | | tracked | KEEP |
| `avatar-styles/` | Generated avatar samples | 668 KB | ignored | DELETE |
| `.env`, `.env.local`, `.env.local.backup-2026-11-29` | Secrets | | ignored | KEEP `.env.local`. Delete the dated backup after confirming it is stale. **Never commit** |
| `dev.db`, `prisma/dev.db` | Empty SQLite (0 B) | 0 | ignored | DELETE |
| `tsconfig.tsbuildinfo`, `next-env.d.ts` | Generated | | ignored | leave |
| `.vercel/` | Project link (8 KB) | | ignored | KEEP |
| `public/landing/*.mp4` | Promo and film videos: 39 MB, 19 MB, 12.6 MB, 4.8 MB, plus `public/help/canvas-connect.mp4` 2.3 MB | 77 MB | tracked | UNSURE. Needed for the site. Consider moving to blob storage / CDN eventually |
| `native/Shared/Assets.xcassets/.../ios-1024.png` | App icon | 1.1 MB | tracked | KEEP |
| `ios/Docket Native/Docket Native.xcodeproj/xcshareddata/xcschemes/Docket Native.xcscheme` | Shared scheme | | **tracked already** (commit "Add shared Xcode scheme") | KEEP. **Not** an untracked leftover. `xcuserdata/` is ignored correctly |
| `.claude/launch.json`, `.claude/settings.local.json`, `.claude/agents/` | Local tool config | | ignored | KEEP local |
| `.codex/hooks.json`, `.github/agents`, `.github/hooks`, `.github/skills` (2.4 MB), `.agents/` (6.7 MB) | Copies of the Impeccable / skill install for **Codex and Copilot**, not Claude Code | | untracked (`.agents` ignored) | UNSURE. Delete if you only use Claude Code |
| `.github/workflows/` | CI | | tracked | KEEP |
| Untracked `.claude/skills/*` (animate, break-ui, impeccable, …) | See section 4 | | untracked | Commit or leave local, decide once |

### `.gitignore` gaps

1. `.next-verify/` (1.2 GB), `ANNOUNCEMENT-docket-2.md` and `avatar-styles/` are hidden only by your personal `.git/info/exclude`, not by `.gitignore`, so a fresh clone would show them. Add `/.next*/` to `.gitignore` (replaces `/.next-build/`).
2. `.codex/`, `.github/agents|hooks|skills` are not ignored, so they keep appearing as untracked. Ignore them or commit them deliberately.
3. `/.claude/*` is ignored but `!/.claude/skills/` re-includes **everything** in skills, so any new skill folder shows as untracked noise (14 of them now).
4. `ANNOUNCEMENT-docket-2.md` and `avatar-styles/` are covered only by the local exclude (see 1).
5. `/.taste-skill` is ignored (good): `docket/.taste-skill` is 416 MB of video captures.
6. `*.db` is ignored (good). `.env*` ignored (good).

---

## 4. Skills

Claude Code reads skills from `~/.claude/skills/` (user) and `<project>/.claude/skills/` (project). It does **not** read `.agents/skills`, `.github/skills` or `.codex` (those are for Codex, Copilot and other agents). The only exception is `~/.claude/skills/find-skills`, a symlink to `../../.agents/skills/find-skills` that does resolve.

I checked every `SKILL.md` for `---` frontmatter with `name:` and `description:`. **All 40+ files are valid.** Nothing is broken. Visibility was checked against this session's skill list.

### Project skills (`docket-usability/.claude/skills`)

| Skill | Tracked in git? | Seen by Claude Code here? | Notes |
|---|---|---|---|
| docket-design, emil-design-eng, apple-design, choreograph, animation-performance, make-interfaces-feel-better, frontend-design | Yes | Yes | Good. (In the `docket` checkout `frontend-design` is deleted-uncommitted) |
| animate, break-ui, find-animation-opportunities, improve-animations, mobile-native, review-animations, taste-skill | **No** (untracked) | Yes | Valid. **Duplicates** of the same names in `~/.claude/skills` |
| impeccable | No | Yes | Valid. Also installed in `.agents` and `.github`. Registers a SessionStart/PostToolUse/Stop hook in `.claude/settings.local.json` |
| neon, neon-postgres, ui-ux-pro-max, vercel-react-best-practices, web-design-guidelines, webapp-testing | No | Yes | Valid. Also duplicated in `.agents/skills` |

### User skills (`~/.claude/skills`)

animate, animation-performance, animation-vocabulary, apple-design, ask-sonner, break-ui, emil-design-eng, find-animation-opportunities, improve-animations, mobile-native, review-animations, taste-skill, plus `find-skills` (symlink). **All visible.**

Not shown in this session's list but valid: **`pick-ui-library`** and **`prototype`**. Both set `disable-model-invocation: true`, so they run only when you type `/pick-ui-library` or `/prototype`. They aren't broken, just manual-only.

### Real problems

- Same skill in two places (`~/.claude/skills` and project `.claude/skills`): animate, animation-performance, apple-design, break-ui, emil-design-eng, find-animation-opportunities, improve-animations, mobile-native, review-animations, taste-skill. The project copy wins, which may differ from the user copy. Pick one location.
- `taste-skill` folder name does not match `name: design-taste-frontend`. Works, but you see it listed as "taste-skill (design-taste-frontend)". Rename one for sanity.
- Plugin skills (cowork-plugin-management, anthropic-skills:*, unslop-text) come from plugins, not files here. `~/.claude/plugins` holds the cache only.

---

## 5. Proposed clean structure

**Work in one folder: `~/Developer/docket-usability`** on branch `ios-native`, until #129 merges. After that, work in `~/Developer/docket` on a fresh branch. Don't keep both active: you pay twice in `node_modules` and `.next`.

**Branch names:**
- `main` = production, `redesign` = test. Never commit directly.
- Features: `feat/<short-name>`; fixes: `fix/<short-name>`; native app: `ios/<short-name>`.
- Stop using auto names like `claude/project-thread-xxxxxx` for long-lived work. Rename or accept they are throwaway.
- One branch per PR; delete it after merge (turn on GitHub "Automatically delete head branches").

### Actions, safest to riskiest (NOT run)

**Tier 0: pure caches, regenerate on demand (frees ~10 GB)**
```bash
rm -rf ~/Developer/docket-usability/.next-verify ~/Developer/docket-usability/.next-build
rm -rf ~/Developer/docket/.next
rm -f ~/Developer/docket-usability/dev.db ~/Developer/docket-usability/prisma/dev.db
```

**Tier 1: gitignore tidy (a commit, easy to revert)**
```bash
cd ~/Developer/docket-usability
sed -i '' 's#^/.next-build/#/.next*/#' .gitignore
printf '\n# other agents\n/.codex/\n/.github/agents/\n/.github/hooks/\n/.github/skills/\n' >> .gitignore
```

**Tier 2: big generated folders you can rebuild**
```bash
rm -rf ~/Developer/docket-usability/mobile/ios ~/Developer/docket/.taste-skill
```

**Tier 3: sync the main checkout (read what changes first)**
```bash
cd ~/Developer/docket
git diff --stat   # confirms only the 2 deleted frontend-design files
git restore .claude/skills/frontend-design
git pull --ff-only origin redesign
```

**Tier 4: delete local branches already proven merged**
```bash
cd ~/Developer/docket
git branch -d docket-rebuild staging test ship redesign-work
git fetch -p
```
(`-d` refuses if anything is unmerged. Don't use `-D`.)

**Tier 5: delete merged remote branches (after confirming each PR is MERGED)**
```bash
git push origin --delete claude/ship-app-google-signin claude/ship-sheets-3-6-3 claude/ship-mobile-3-6 claude/ship-priority-colors \
  claude/invite-changelog-1796441802 claude/invite-note-365-1796442066 claude/invite-prompt-1796441662 \
  claude/project-thread-fjp69i claude/project-thread-fjp69i-main claude/project-thread-f24pd9 \
  claude/project-thread-2o2e09 claude/project-thread-al6kii claude/project-thread-al6kii-prod \
  claude/project-thread-zrkvnd claude/project-thread-zrkvnd-main claude/project-thread-zi4eqo claude/guide-ideas-main \
  claude/project-thread-j37j49 claude/project-thread-drisi9 claude/project-thread-e461v8 claude/project-thread-r3w4vq
```
Branches are recoverable from the PR page ("Restore branch") for a while.

**Tier 6: skills housekeeping**
```bash
# remove the duplicates from the project, keep the user copies (or the reverse)
cd ~/Developer/docket-usability/.claude/skills
rm -rf animate break-ui find-animation-opportunities improve-animations mobile-native review-animations taste-skill
```
Only if you want one source of truth. Decide first.

**Tier 7: ask first**
- Delete `~/Developer/docket-git-backup` (after Tier 3–5 and a final `git fsck` on the live repo).
- Decide `app-build`, `docket-rethink`, `to-redesign`, `backup/local-nov28`, the old Nov 29 `claude/project-thread-*` branches, `avatar-eval-assets`, `admin-access-prod`, `wizardly-gauss-f135ez`.
- `mobile/` source (after #128 is decided).
- `claude/project-thread-a434qq` (Terms/Privacy WIP): **never delete without asking**.
- Close or merge #128/#129/#130: yours to decide.

---

## Summary

You have **one repo**, not two. `docket-usability` is a worktree of `~/Developer/docket`, and they share branches and the stash. About **10 GB** is rebuildable cache: `docket/.next` (6.4 GB), `.next-verify` (1.2 GB), `.next-build`, `mobile/ios` (674 MB), `.taste-skill` (416 MB). `~/Developer/docket` is on a stale `redesign`, 29 commits behind, with 2 deleted skill files. There are roughly 75 branches. About 25 are PR-merged and safe to archive. The Terms/Privacy WIP (`a434qq`), `app-build` and the three open PRs (#128–#130) hold real unmerged work. All skills have valid frontmatter. Nothing is broken, but many are duplicated between `~/.claude/skills` and the project. `.agents`, `.github/skills` and `.codex` are for other tools, not Claude Code. The Xcode shared scheme is already committed.

**Top 5 actions**
1. Delete the caches (Tier 0), freeing about 8 GB, risk-free.
2. Fix `.gitignore` for `.next-verify` and the other-agent folders.
3. Update `~/Developer/docket` (restore skills, fast-forward `redesign`).
4. Delete merged local and remote branches (Tiers 4–5).
5. Pick one skills location and remove duplicates.
