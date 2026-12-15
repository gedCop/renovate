# renovate
a capstone project for mercor

Self-hosted [Renovate](https://github.com/renovatebot/github-action) run by GitHub Actions every Saturday at 9pm UTC (`.github/workflows/renovate.yml`). It can also be started manually (Actions > Renovate > Run workflow, with optional dry-run).

## Opting a repository in
Set the gedCop organization custom property `enable_renovate` to `true` on the repository. Only those repositories are processed.

## Configuration
- Shared config for all repos lives in [gedCop/renovate-config-action](https://github.com/gedCop/renovate-config-action) (`config.js`: bundler, nuget, npm), which bundles and runs the Renovate action with it (pinned via `@v2`).
- A repository may add its own `renovate.json` to override settings; it is optional.

## Setup (one time)
1. Create the org custom property `enable_renovate` (true/false).
2. Create a GitHub App with read/write on Contents, Pull requests, Issues, Workflows; read on Metadata, Dependabot alerts and Organization custom properties; install it on gedCop.
3. Add repository secrets `RENOVATE_CLIENT_ID` and `RENOVATE_APP_PRIVATE_KEY`.

See [docs/WORK_LOG.md](docs/WORK_LOG.md) for the build log.

## Rate limiting
The per-repo matrix runs at most 30 jobs in parallel. Change it with the repo variable `RENOVATE_MAX_PARALLEL` or the `max_parallel` input on manual runs.
