# Trajectory: how we got here

Chronological record of requests, decisions, mistakes and verification. `WORK_LOG.md` describes *what* each iteration contains; this file explains *why* and *how it was checked*.

## Starting point
Goal: weekly self-hosted Renovate via GitHub Actions for opt-in gedCop repos; output lives in `gedCop/renovate`.
Decisions made with the owner up front:
- Auth: GitHub App (not a PAT).
- Opt-in: org custom property `enable_renovate=true` (not an explicit repo list, not per-repo onboarding).
- Schedule: Saturday 9pm (cron is UTC-only, so 21:00 UTC; timezone assumed).
- Config: one shared `config.js`; a repo's own `renovate.json` is an optional override.
- Documentation must be produced as work proceeds (hence this folder).

## Timeline
| # | Trigger (owner feedback) | Decision / change | Why | Verification |
|---|---|---|---|---|
| 1 | Initial request | Single job: checkout, app token, discover repos, one Renovate run; `config.js` in this repo | Simplest working shape | `renovate-config-validator` passed; YAML parsed |
| 2 | "One failure would affect the run" and "config without checkout" | Split into `discover` + matrix `renovate` (`fail-fast: false`); config moved to composite action `renovate-config-action` v1 that copies `config.js` to the runner | Failure isolation; no checkout. Read the Renovate action source first: it mounts `configurationFile` by absolute path, so any location works | YAML parsed; not run |
| 3 | "Show iteration 1 and 2 documented" | Archived iteration 1 as inert `.txt` in `docs/iteration-1/` from git history; rewrote WORK_LOG with comparison table | Keep both versions reviewable without GitHub running the old workflow | Files compared against commit `78bf1fe` |
| 4 | "Rate limits need handling" | `strategy.max-parallel`, default 30; override via repo variable `RENOVATE_MAX_PARALLEL` or dispatch input | Stay under App primary/secondary limits; tunable without code changes | YAML parsed |
| 5 | "Need a run summary" | Discovery list in job summary; per-repo result artifacts; final `summary` job table (status, PRs created, dry-run banner) | Visibility into what was discovered and what PRs resulted | YAML parsed; **not exercised** (PRs found via `renovate/*` branches created since run start, an untested heuristic) |
| 6 | "Action was designed wrong: it should contain the Renovate action itself" | `renovate-config-action` v2: composite action runs `renovatebot/github-action@v48.0.3` with `${{ github.action_path }}/config.js` | My v1 split config from the Renovate version it must match; pinning the action tag now pins both. v1 kept but unused | YAML parsed; **not run**, so `github.action_path` resolution inside the nested step is unconfirmed |
| 7 | "Add `helpers:pinGitHubActionDigests` and github-actions" | Extend preset; add `github-actions` to `enabledManagers` (v2.1.0) | Pin action digests | `renovate-config-validator` |
| 8 | "Group updates to avoid multiple PRs" | `group:all` (v2.2.0) | Single PR per repo | `renovate-config-validator` |
| 9 | "Major and security PRs separate from minor/patch" | Replaced `group:all` with a minor/patch/pin/digest group; majors ungrouped and labelled; `vulnerabilityAlerts` own PR (v2.3.0) | Refinement of #8. Message wording ("no major...") was ambiguous; I interpreted it as "keep separate" and flagged it | `renovate-config-validator` |
| 10 | "Only take packages older than 5 days" | `minimumReleaseAge: '5 days'`, `internalChecksFilter: 'strict'`; security exempt (v2.4.0) | Cooldown against bad fresh releases; security fixes should not wait (my assumption, flagged) | `renovate-config-validator` |
| 11 | "Semantic commits must be enabled for go version bumps" | `semanticCommits: 'enabled'` (v2.5.0) | Conventional prefixes for version tooling. "go version bumps" interpreted loosely; `gomod` not enabled, flagged | `renovate-config-validator` |
| 12 | Owner hit two setup problems: token lacked Workflows permission (workspace); `app-id` is deprecated (context) | Switched to `client-id` / secret `RENOVATE_CLIENT_ID`; scoped each token's permissions explicitly, incl. `permission-workflows: write` | Both were facts I did not have: I never scoped the token and used a deprecated input. Deprecation confirmed in `create-github-app-token` v3 `action.yml` | YAML parsed; not run |

## Mistakes and corrections
- **Iteration 1 coupled discovery and execution** in one job, so a failure anywhere hurt everything. Fixed in #2.
- **v1 of the config action split the config from the Renovate version.** The owner caught this ("context issue"); fixed in #6 with a breaking v2.
- **Tooling hiccups (no impact on output):** PowerShell blocked `npx.ps1` (used `npx.cmd`); Python was not installed (used `js-yaml` via npx for YAML parsing); an early file `create` failed because the file existed (deleted and recreated).
- **Release handling:** each config change is a new release (v2.1.0 to v2.5.0) with the floating `v2` tag force-moved so the workflow's `@v2` follows. Convenient, but it means `v2` is mutable; pin a full tag or SHA if immutability is wanted.

## Verified vs not verified
Verified: `config.js` validates against Renovate's config validator at every revision; workflow and action YAML parse; the opt-in property exists and is `true` only on ruby_renovate, nuget_renovate, npm_renovate (checked via the org API).
Not verified: no workflow run has happened. Unconfirmed: app secrets exist (secret list returned empty), the `summary` PR detection, `github.action_path` in the nested action, Dependabot-alerts permission for security PRs, and that the minor/patch group and release-age behave as intended against real repos.

## Real runs`nSee [RUNS.md](RUNS.md): run 1 failed (missing `RENOVATE_CLIENT_ID` secret), run 2 failed (requested token permissions not granted), run 3 passed as a dry run.`n`n## Recommended next step
Merge PR #1, then run Actions, Renovate, Run workflow with `dry_run` on and check the run summary and logs.
