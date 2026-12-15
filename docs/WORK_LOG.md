# Work log

Ten iterations (see [TRAJECTORY.md](TRAJECTORY.md) for the reasoning, mistakes and verification behind each). The first two: Iteration 1 is archived (inactive `.txt`) in [`docs/iteration-1/`](iteration-1/); iteration 2 is the live implementation.

## Iteration 1: single job, config from checkout
Files: [`iteration-1/renovate.yml.txt`](iteration-1/renovate.yml.txt), [`iteration-1/config.js.txt`](iteration-1/config.js.txt) (commit `78bf1fe`).

- **Trigger:** cron `0 21 * * 6` (Saturday 9pm UTC) plus `workflow_dispatch` (dry-run, log level).
- **Flow:** one `renovate` job: checkout (to get `config.js`) -> GitHub App token -> discover repos with org property `enable_renovate == true` -> one Renovate run over all of them via `RENOVATE_REPOSITORIES`.
- **Config:** `config.js` in this repo: GitHub platform, no onboarding PRs, `requireConfig: optional` (a repo's `renovate.json` is only an override), managers bundler/nuget/npm.
- **Validation:** `renovate-config-validator config.js` passed.
- **Problems found in review:**
  1. Discovery and Renovate share one job, so a failure in either, or in one repo, affects the whole run.
  2. Requires a checkout just to obtain the config.

## Iteration 2 (current): discover job + matrix job + config action
Files: [`.github/workflows/renovate.yml`](../.github/workflows/renovate.yml); config in [gedCop/renovate-config-action](https://github.com/gedCop/renovate-config-action) `v1` (commit `59bcfde` here).

- **`discover` job:** app token -> finds opted-in repos -> outputs `repos` (JSON array) and `count`.
- **`renovate` job:** `needs: discover`, skipped when `count == 0`; matrix over repos with `fail-fast: false`, so each repo runs in isolation and one failure doesn't stop the others.
- **Config without checkout:** composite action `gedCop/renovate-config-action` copies its bundled `config.js` to `$RUNNER_TEMP/renovate-config/` and outputs `config-file`. `renovatebot/github-action` mounts the file by absolute path, so no workspace is needed.
- **Removed:** `config.js` from this repo (now only in the action repo).
- **Validation:** workflow YAML parses.

## Iteration 3: rate-limit control
- Added `strategy.max-parallel` to the `renovate` matrix, default **30**, to stay under GitHub App primary and secondary rate limits.
- Tunable without code changes: repo variable `RENOVATE_MAX_PARALLEL` (scheduled runs) or the `max_parallel` input on manual dispatch (takes precedence). Lower it if you see secondary rate-limit / 403 errors; raise it if runs are slow and limits are healthy.
- Note: a matrix is capped at 256 jobs by GitHub.

## Iteration 4: run summary
- `discover` writes the list of discovered repositories to the job summary and outputs `started_at`.
- Each matrix job records `{repo, outcome, prs}` (PRs from branches `renovate/*` created since `started_at`; none/"dry run" when `dry_run` is true) and uploads it as artifact `result-<owner>_<repo>`.
- New `summary` job (`if: always()`) downloads all results and writes a table to the run summary: repository, success/failed, PRs created (linked), and a dry-run banner. Repos whose job never finished show "no result".

## Iteration 5: action bundles Renovate + config
- Design fix: `renovate-config-action` v1 only placed `config.js`, leaving the workflow to pair it with a Renovate action version. v2 is a composite action that runs `renovatebot/github-action@v48.0.3` itself with `configurationFile: ${{ github.action_path }}/config.js`, so the config always matches the Renovate action version it ships with (pin `@v2`).
- Inputs: `token`, `repository`, `dry-run`, `log-level`.
- Workflow now has a single `gedCop/renovate-config-action@v2` step; the separate "Place Renovate config" and direct Renovate steps were removed. `v1` remains tagged but unused.

## Iteration 6: pin action digests
- Action config (2.1.0, floating tag 2 moved) now extends `helpers:pinGitHubActionDigests` and enables the `github-actions` manager, so workflow action references in opted-in repos are updated and pinned to digests. Validated with `renovate-config-validator`.

## Iteration 7: single grouped PR
- Action config (`v2.2.0`, floating `v2` moved) extends `group:all`: all updates (including pinned digests) land in one PR per repository. Trade-off: major updates are bundled too; override per repo in `renovate.json` if needed. Validated with `renovate-config-validator`.

## Iteration 8: separate major and security PRs
- Replaced `group:all` (`v2.3.0`, `v2` moved). Now: minor/patch/pin/digest updates -> one PR (`minor and patch updates`); major updates -> one PR per dependency, labelled `major`; security fixes (`vulnerabilityAlerts`) -> their own `security updates` PR, labelled `security`.
- Assumption: read the request as 'major and security PRs are kept separate from minor/patch'. If major updates should instead be disabled, add a `major` rule with `enabled: false`.
- Security PRs rely on GitHub vulnerability alerts, so the GitHub App needs read access to Dependabot alerts.

## Iteration 9: release-age cooldown
- `v2.4.0` (`v2` moved): `minimumReleaseAge: '5 days'` with `internalChecksFilter: 'strict'` so no branch/PR is created for a release younger than 5 days. Security updates (`vulnerabilityAlerts.minimumReleaseAge: null`) are exempt so fixes are not delayed. Validated with `renovate-config-validator`.
- Note: the age check needs the registry to expose release timestamps; datasources without them are not delayed.

## Iteration 10: semantic commits
- `v2.5.0` (`v2` moved): `semanticCommits: 'enabled'` (was `disabled`) so commit/PR titles use conventional prefixes (e.g. `chore(deps):`, `fix(deps):`) that version-bump tooling can read. Validated with `renovate-config-validator`.
- Note: `gomod` is not in `enabledManagers` (target repos are Ruby/NuGet/npm); add it if Go repos opt in.

## Iteration 11: token fixes found while setting up the App
- **Workspace issue:** the installation token lacked the Workflows permission, so Renovate could not update workflow files (github-actions manager / digest pinning). The App needs Workflows: write, and the workflow now requests it explicitly (`permission-workflows: write`) along with contents, pull-requests, issues (write), metadata and vulnerability-alerts (read). The discover job's token is scoped to org custom properties (read) and metadata (read) only.
- **Context issue:** `actions/create-github-app-token` deprecated `app-id` (verified in the v3 `action.yml`: `deprecationMessage: Use 'client-id' instead`). Replaced with `client-id: ${{ secrets.RENOVATE_CLIENT_ID }}`; secret `RENOVATE_APP_ID` is no longer used.
- Both were gaps in what I was told/knew (my earlier plan and docs listed Workflows RW on the App but never scoped the token, and I used the deprecated input), found by running against the real App rather than by validation.

## Iteration 12: remove token permission blocks
- Removed the `permission-*` inputs from both `create-github-app-token` steps. The tokens now carry whatever the App installation is granted, so the App itself must have Contents, Pull requests, Issues, **Workflows** (write), Metadata, Dependabot alerts (read) and Organization custom properties (read). Trade-off: simpler workflow, but no per-job least-privilege scoping (the discover job's token is as broad as the Renovate job's).

## Differences at a glance
| | Iteration 1 | Iteration 2 |
|---|---|---|
| Jobs | 1 | 2 (discover + matrix) |
| Failure isolation | none | per repository |
| Config source | checkout of this repo | `renovate-config-action@v1` |
| Checkout needed | yes | no |

## Manual prerequisites (not automatable here)
- Org custom property `enable_renovate` (true/false) set to `true` on target repos (done for ruby_renovate, nuget_renovate, npm_renovate).
- GitHub App (Contents, Pull requests, Issues, Workflows RW; Metadata R; Dependabot alerts R; Org custom properties R) installed on gedCop; secrets `RENOVATE_CLIENT_ID`, `RENOVATE_APP_PRIVATE_KEY` on this repo.
