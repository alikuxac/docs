import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RepoConfig } from './types';
import { buildProjectCatalog, getProjectContext } from '../src/utils/project-catalog';

const repositories: RepoConfig[] = [
  { id: 'metrics', name: 'Metrics', remote: 'https://example.com/metrics.git', type: 'minecraft-mod', category: 'Minecraft Mods', versions: ['1.21.1'], lifecycle: [{ version: '1.21.1', status: 'active' }] },
  { id: 'cli', name: 'Example CLI', remote: 'https://example.com/cli.git', type: 'standard', category: 'Developer Tools', branches: {
    stable: { branch: 'main', displayName: 'Current release', subPath: 'v1.0' },
    development: { branch: 'next', displayName: 'Next release', subPath: 'next' },
  } },
  { id: 'missing', name: 'Not synced', remote: 'https://example.com/missing.git', type: 'standard', category: 'Other', branches: { stable: { branch: 'main', displayName: 'Stable' } } },
];
const entries = [
  { id: 'mods/metrics', data: { title: 'Metrics', description: 'A mod.' } },
  { id: 'mods/metrics/1211/configuration', data: { title: 'Configuration' } },
  { id: 'mods/metrics/versions', data: { title: 'Version support' } },
  { id: 'projects/cli', data: { title: 'Example CLI', description: 'A command line tool.' } },
  { id: 'projects/cli/v10/getting-started', data: { title: 'Getting started' } },
];

test('groups available projects by configured category with the right version labels and guide routes', () => {
  const categories = buildProjectCatalog(repositories, entries);
  assert.deepEqual(categories.map((category) => category.name), ['Minecraft Mods', 'Developer Tools']);
  assert.deepEqual(categories.map((category) => category.projects.length), [1, 1]);
  const mod = categories[0].projects[0];
  assert.deepEqual(mod.versionLabels, ['Minecraft 1.21.1']);
  assert.equal(mod.versionSupport, '/mods/metrics/versions/');
  const cli = categories[1].projects[0];
  assert.deepEqual(cli.versionLabels, ['Current release']);
  assert.equal(cli.guide?.href, '/projects/cli/v10/getting-started/');
  assert.equal(cli.versionSupport, undefined);
});

test('keeps projects in the same category together and supplies defaults when category is omitted', () => {
  const categories = buildProjectCatalog([
    repositories[1], { ...repositories[0], category: 'Developer Tools' },
    { ...repositories[1], id: 'library', category: undefined },
  ], [...entries, { id: 'projects/library', data: { title: 'Library' } }]);
  assert.deepEqual(categories.map((category) => category.name), ['Developer Tools', 'Projects']);
  assert.equal(categories[0].projects.length, 2);
});

test('identifies Minecraft stable and dev context separately from standard branch labels', () => {
  const mod = getProjectContext(repositories, 'mods/metrics/1211-dev/configuration');
  assert.equal(mod?.versionLabel, 'Minecraft 1.21.1');
  assert.equal(mod?.track, 'Dev preview');
  assert.equal(mod?.versionHref, '/mods/metrics/versions/');
  const stable = getProjectContext(repositories, 'projects/cli/v10/getting-started');
  assert.equal(stable?.versionLabel, 'Current release');
  assert.equal(stable?.track, 'Stable');
  assert.equal(stable?.versionHref, undefined);
  const dev = getProjectContext(repositories, 'projects/cli/next/api');
  assert.equal(dev?.versionLabel, 'Next release');
  assert.equal(dev?.isDev, true);
  assert.equal(getProjectContext(repositories, 'about'), undefined);
});
