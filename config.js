// Shared self-hosted Renovate configuration for all opted-in gedCop repositories.
// Repositories may override settings with their own renovate.json (optional).
module.exports = {
  platform: 'github',
  // Repositories are supplied by the workflow (RENOVATE_REPOSITORIES) after
  // filtering on the org custom property enable_renovate=true.
  autodiscover: false,
  // Do not open onboarding PRs; this config applies without a repo config file.
  onboarding: false,
  requireConfig: 'optional',
  extends: ['config:recommended'],
  // Covers Ruby (bundler), NuGet and npm via the default enabled managers.
  enabledManagers: ['bundler', 'nuget', 'npm'],
  prConcurrentLimit: 5,
  labels: ['dependencies'],
  semanticCommits: 'disabled',
};
