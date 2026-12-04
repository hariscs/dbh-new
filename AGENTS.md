# AGENTS.md

Instructions for AI coding agents working in this project. This is the cross-tool
entry point: Codex, Cursor, GitHub Copilot, Gemini CLI, Aider, Zed, Windsurf, and
others read `AGENTS.md`. Claude Code reads `CLAUDE.md`, which imports this file, so
there is a single source of truth.

## What this is

The District Behavioral Health public website: a headless Next.js 16 frontend
that renders content from a custom Builder API with SSG + ISR, and deploys as a
standalone artifact to EC2 via GitHub Actions. The live site still reads WordPress
(on the `cms.` subdomain). `apps/backend` replaces WordPress with a Payload CMS
backend serving the same API; it runs at cms-next.districtbehavioralhealth.com with
a test copy of the website at next.districtbehavioralhealth.com, and the live site
switches over at the cutover (build-plan item 15).

**Repo layout:** pnpm workspace. The website lives in `apps/frontend/`, and every `src/`,
`public/`, `next.config.ts` and `knip.json` path in these docs is relative to it.
`apps/backend/` is the Payload CMS + Postgres backend replacing WordPress: read
`apps/backend/AGENTS.md` before working there (and `apps/frontend/AGENTS.md` for the website). Run commands
from the repo root.

**Branches:** backend work, and website work that needs the new backend, goes on
`feat/backend` (or branches off it). Pushes there deploy cms-next and next. `main`
is the live website.

This project is built with the **AI Blueprint**, a workflow layer, not an
app skeleton. To start a new project, scaffold the app first in an empty folder
(create-next-app, Vite, etc.), then overlay these files on top. Never run a
framework scaffolder inside a directory that already holds the blueprint files
(`AGENTS.md`, `CLAUDE.md`, `.agents/`, `.claude/`, `blueprint/`); it fails
because the directory isn't empty.

New here? `README.md` explains the whole workflow.

## Read these for full context

- `blueprint/context/project-overview.md` - the project's source of truth
- `blueprint/context/coding-standards.md` - conventions to follow
- `blueprint/context/ai-interaction.md` - how to work with the user on this project
- `blueprint/context/current-feature.md` - the one feature, fix, or rollback being built right now

## Plan First (ALWAYS follow)

- **Before any change, present a plan and stop.** List the files to touch, what changes in each,
  the commands that will run, and anything that needs a decision. Then wait.
- **End every plan with the question.** Ask whether to implement it as written or change it. Do
  not assume either answer.
- **Proceed only on an explicit go-ahead** ("go", "go ahead", "do it", "yes"). Any other reply is
  a request for changes: revise the plan and present it again.
- **Stay inside the approved plan.** If the work reveals something the plan did not cover, stop
  and present the addition before doing it. Do not fold extra work into an approved step.
- Questions and reviews are answered directly; they need no plan. The plan applies to anything
  that edits files, installs packages, or changes state.

## Commands and Git (ALWAYS follow)

- **Base branch until the cutover: `feat/backend`.** Work that touches `apps/backend`, or website work that
  needs the new backend, starts from `feat/backend` and merges back into `feat/backend`, never into `main`. Where
  a skill (`/complete`, `/autopilot`, `/rollback`) says "merge to main", use the branch the work started from.
  Merging `feat/backend` into `main` is the cutover itself and happens only on the user's explicit say.

- **Never run git commands that change state** (`add`, `commit`, `reset`, `checkout`, `rebase`,
  `merge`, `push`, `stash`) unless the user explicitly asks in that same message. Invoking a skill
  that commits or merges (`/complete`, `/autopilot`) counts as asking. Read-only git (`status`,
  `diff`, `log`) is fine.
- **"Give me commits" means grouped commits handed over, not run.** Group by concern so no file is
  staged partly, and give each group its own code block: the `git add` command with one path per
  line, each line but the last ending in ` \`, then `git commit -m "<type>: <subject>"`. Quote
  paths with spaces. Subject line only, no AI attribution.
- **Nothing merges or pushes to `main` or `staging` without the user's explicit say.** Pushes there
  deploy production and staging automatically. Work happens on short-lived branches.
- **Do not run other state-changing commands until asked**: package installs, database writes,
  container starts, file deletions, and anything touching a remote system (WordPress, EC2,
  GitHub) happen only when the user has asked for the task that requires them. Verification
  commands (typecheck, build, knip, read-only queries) may run freely.
- **When in doubt, hand over the command** instead of running it.

## Working Rules (ALWAYS follow)

- **Read before you claim.** Read every function, route or query end to end before writing a
  type, a contract, or a statement about what it does. Where the code is unread, say so; never
  fill in from the name.
- **Follow the data, not just the source.** When changing a value's format, type or shape, find
  every site that reads, compares or renders it and change them in the same pass.
- **One concern per task, no speculative changes.** Touch only the files the task requires. Do not
  rename, reorder or reformat unrelated code; it pollutes diffs.
- **No new dependencies without approval.** Check whether the package is already installed first.

## Workflow

Build one feature, fix, or rollback at a time, behind review gates. Each step's instructions
are plain markdown skills any capable agent can read and follow. The workflow is
exposed through tool-specific adapters:

- Codex and Cursor: `.agents/skills/<skill>/SKILL.md` (Cursor also loads
  `.cursor/rules/project.mdc`, which points here)
- Claude Code: `.claude/skills/<skill>/SKILL.md`

Unused adapters can be removed. Codex-only projects can delete `CLAUDE.md` and
`.claude/`. Claude Code-only projects can delete `.agents/`, but should keep
`AGENTS.md` because `CLAUDE.md` imports it.

When changing shared workflow behavior, update the matching skill in both
adapter folders so Codex and Claude Code stay aligned.

Core skills:

- `onboard` - tune commands, standards, visibility, ignore rules, and tool adapters after overlaying the Blueprint onto a freshly scaffolded or early project
- `doctor` - read-only Blueprint health check for setup, adapters, plans, overview freshness, and workflow drift
- `adopt` - bootstrap the Blueprint into an existing brownfield app with shipped features
- `overview` - distill the two planning docs into `blueprint/context/project-overview.md`
- `brief` - read-only briefing on an upcoming build-plan feature (scope, dependencies, size) before you spec it
- `feature` - turn a build-plan item into a spec, or propose a reviewed plan addition for a genuinely new feature
- `fix` - document an ad-hoc bug or change into `blueprint/context/current-feature.md`
- `tests` - add or normalize unit testing and turn on the test gate
- `ci` - explicitly set up one project-specific Verify command and matching automatic GitHub checks
- `implement` - build the current spec one small, reviewed step at a time
- `check` - prove the current spec against the running app
- `try` - read-only manual review guide: where to go, what to click, what to expect
- `audit` - branch-aware or full-project review for code quality, security, performance, tests, and standards drift; records findings with durable IDs and statuses in `blueprint/context/findings.md`, where open or fixed P0/P1 findings block `complete`
- `rollback` - plan a safe reversal of a completed feature from its archive and exact git commit, with later-dependency review before code changes
- `complete` - run the final safety pass, log features, fixes, or rollbacks under `blueprint/history/`, then merge with approval
- `release` - optional Render or Vercel deployment readiness, local config, env review, and smoke-test planning
- `prototype` - optional, pre-build static mockups to lock the look
- `status` - read-only progress summary, workflow drift warning, and suggested next action

In Codex, invoke these as skills (`$onboard`, `$overview`, `$feature`,
`$implement`, and so on) or ask naturally, such as "run the overview." In Claude
Code, use the slash commands (`/onboard`, `/overview`, `/feature`, and so on). In
Cursor, type the same names (`/fix`, `/feature`, "run the overview"): the agent
reads `.agents/skills/<name>/SKILL.md` and follows it. In other tools without
native skills, follow the matching `SKILL.md` manually. The
conventions in `blueprint/context/` apply however a step is invoked.

Optional explicit-only skill: `autopilot` can run one bounded spec/build/check
and targeted-audit pass when directly invoked. It may create checkpoint commits
on the feature or fix branch after passing steps, repair confirmed P0/P1 findings
within scope, and rerun affected checks. It stops before `/complete`, merge, push,
deploy, or destructive actions.

Deployment is also explicit. `/release` can prepare local Render or Vercel config
and run readiness checks, but it must stop before deploy, remote service changes,
push, or publish unless the user gives a separate yes in the current chat.

## Automatic verification

Automatic GitHub checks are a separate explicit setup. `/onboard` and `/adopt`
only report existing checks and point to `/ci` or `$ci` when none exist. Running
`/ci` inspects the real project and defines one `Verify` command from checks that
already exist. Use this order when available: typecheck, tests, then build. Never
invent a test runner or another check just to fill the command.

For JavaScript and TypeScript projects, prefer a package script such as `verify`
and use the detected package manager. For other stacks, use the native task
runner or exact combined command. Record the exact command under Commands below.

The optional `.github/workflows/verify.yml` must run that same command for pull
requests and pushes to the default branch. Preserve existing workflows, use the
project's real runtime and install command, and grant only `contents: read` by
default. This setup does not add local git hooks, coverage, browser tests,
security scans, or version matrices. Those remain later project choices.

GitHub branch protection or a ruleset can require the check after the repository
is pushed, but that is a separate remote setting. Missing automatic GitHub
checks do not make the Blueprint unusable.

## Commands

Package manager: pnpm (see `packageManager` in the root `package.json`).

- Dev server: `pnpm dev` (http://localhost:3000; needs `WORDPRESS_URL` in `apps/frontend/.env.local`)
- Backend database: `pnpm db:up` / `pnpm db:down` (Postgres in Docker, `docker-compose.yml`)
- Backend dev server: `pnpm dev:backend` (http://localhost:3003/admin)
- Backend image: `pnpm docker:build` (`Dockerfile`, `devops/`)
- Build: `pnpm build`
- Production server: `pnpm start`
- Typecheck: `pnpm typecheck` (`tsc --noEmit`); backend: `pnpm --dir apps/backend exec tsc --noEmit`
- Dead code check: `pnpm knip` (unused files, exports, and dependencies; config in `knip.json`)

Do not run or set up ESLint. There is no lint step in this project: `next lint`
was removed in Next 16, no eslint config file exists, and the owner does not
want one. The verification gates are the typecheck and the build.

There is no test command yet, so no test gate applies. Testing is
opt-in: run `/tests` or `$tests` to add a runner and record the real test
command here.

Deploys are automatic and branch-based. Pushes to `main` deploy production
(the apex domain) via `.github/workflows/deploy-production.yml`. Pushes to
`staging` deploy staging.districtbehavioralhealth.com via
`.github/workflows/deploy-staging.yml`, which uses the `staging` GitHub
Environment for its secrets. The two workflow files are mirrors: only the
trigger, concurrency group, release retention, disk guard, and build env differ,
so changes to one usually belong in both.

Pushes to `feat/backend` deploy the backend test setup:
`.github/workflows/deploy-cms-next-backend.yml` (changes under `apps/backend/`)
and `deploy-next-frontend.yml` (changes under `apps/frontend/`). See "Deploys" in
`apps/backend/README.md`.
