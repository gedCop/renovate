# Run log: first real executions

Three manual (`workflow_dispatch`) runs of the workflow. Run 3 had `dry_run` on, so no branches or PRs were created (confirmed: `ruby_renovate`, `nuget_renovate`, `npm_renovate` have no PRs).

| Run | Commit | Result | Failing step / reason | Lever | Fix |
|---|---|---|---|---|---|
| [1](https://github.com/gedCop/renovate/actions/runs/49600704280) | `5369788` (merged PR #1) | Failed in `discover` | Create GitHub App token: `client-id` empty (secret `RENOVATE_CLIENT_ID` did not exist); log also warned `app-id` is deprecated | **Context** (deprecated input, wrong secret name) and **workspace** (secret not created) | Use `client-id` + `RENOVATE_CLIENT_ID`; owner created the secret |
| [2](https://github.com/gedCop/renovate/actions/runs/49604211017) | `0dead51` | Failed in `discover` | Create GitHub App token: "The permissions requested are not granted to this installation" | **Instructions** (my explicit `permission-*` block asked for permissions the installation did not grant) | Owner asked to remove the permission block (commit `6d3636f`); token now inherits the installation's grants |
| [3](https://github.com/gedCop/renovate/actions/runs/49606837347) | `6d3636f` | Success: `discover`, 3 matrix jobs, `summary` | none | n/a | n/a |

## Comparison
- Run 1 to 2: the token step started working (client-id accepted), exposing the next failure, over-specified permissions. Each run moved the failure one step later.
- Run 2 to 3: removing the permission block let the token mint; discovery, the three-repo matrix and the summary job all ran.
- Note on run 2: the permission block was my addition to be least-privilege. It was a reasonable idea but I could not know the installation's exact grants. Simpler was more robust here.

## What run 3 confirmed (from logs)
- Opt-in discovery found exactly `ruby_renovate`, `nuget_renovate`, `npm_renovate`; matrix created one job each.
- Dry-run propagated end to end: `dry-run: true` into the action, `RENOVATE_DRY_RUN: full` in the container, and lines such as `DRY-RUN: Would commit files to branch renovate/minor-and-patch-updates`.
- Grouping works as designed: one `minor-and-patch-updates` branch, with majors on their own branches (for example `renovate/minitest-6.x`, `renovate/rack-3.x`, `renovate/ruby-4.x`, `renovate/actions-checkout-7.x`).
- `github.action_path` config resolution inside the nested action worked (the config was applied, evidenced by the grouping above).

## Observations worth a human look
- Ruby and Ubuntu major bumps (`ruby-4.x`, `ubuntu-26.x`) are proposed as individual PRs; that is the intended "majors separate" behaviour but may be noisy.
- Not yet verified: the content of the `summary` job's table, a non-dry run actually opening PRs (and the PR-detection heuristic in the summary), the 5-day release-age filter, and security PR behaviour.

## Next
Run once with `dry_run` off on a low-risk repo, then check the summary table lists the created PRs.

## Run 4 (final, non-dry-run)
[Run 49610088024](https://github.com/gedCop/renovate/actions/runs/49610088024), commit 8e9b0fa: success (discover, 3 matrix jobs, summary). dry-run false. Real PRs created in all three repos: a pinned/minor-and-patch group PR (#1 each) plus separate PRs for other updates (ruby: actions/checkout v7; nuget: xunit monorepo; npm: jest v27.5.1). Titles use semantic prefix chore(deps). Still unverified: 5-day age filter effect, security PR path, summary table content/PR-detection heuristic.

## Verification from PR checks
- 5-day release age: confirmed. Each Renovate PR in ruby_renovate, nuget_renovate and npm_renovate has a renovate/stability-days check (pending, 'Updates have not met minimum release age requirement').
- Finding: ruby_renovate PR #1 has failing renovate/artifacts (artifact file update failure) plus failing docker and test checks. Not yet diagnosed; likely a Gemfile.lock/bundler artifact issue in the target repo rather than the workflow.
