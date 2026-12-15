# Work log

## Step 1: Shared config (`config.js`)
- Global Renovate config: GitHub platform, no onboarding PRs, `requireConfig: optional` so a repo's `renovate.json` is only an override.
- Managers limited to bundler, nuget, npm (ruby_renovate, nuget_renovate, npm_renovate).
- Validation: `renovate-config-validator config.js` -> "Config validated successfully".

## Step 2: Workflow (`.github/workflows/renovate.yml`)
- Schedule `0 21 * * 6` (Saturday 9pm UTC) plus manual dispatch (dry-run, log level).
- GitHub App token -> queries `/orgs/gedCop/properties/values` for repos with `enable_renovate == true` -> passes them as `RENOVATE_REPOSITORIES`; skips Renovate if none.
- Runs `renovatebot/github-action@v48.0.3` with `config.js`.

## Step 3: Docs
- README documents setup and opt-in.

## Step 4: Two jobs, config action (follow-up)
- Split into `discover` (finds opted-in repos, outputs JSON list) and `renovate` (matrix, `fail-fast: false`, one job per repo) so one repo's failure doesn't stop others.
- Moved `config.js` into new repo `gedCop/renovate-config-action` (composite action, tag `v1`) which copies it to `$RUNNER_TEMP` and outputs its path; the workflow no longer checks out. The Renovate action mounts the file by absolute path, so any location works.
- Removed `config.js` from this repo.

## Manual prerequisites (not automatable here)
- Org custom property `enable_renovate` (true/false) set to `true` on target repos.
- GitHub App (Contents, Pull requests, Issues, Workflows RW; Metadata R; Org custom properties R) installed on gedCop; secrets `RENOVATE_APP_ID`, `RENOVATE_APP_PRIVATE_KEY` on this repo.
