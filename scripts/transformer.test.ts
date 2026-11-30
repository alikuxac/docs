import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { DocTransformer } from './transformer.js';
import matter from 'gray-matter';

test('rewrites imported README links to published versioned docs and keeps fragments', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'docs-links-'));
  try {
    const source = path.join(root, 'README.md');
    await writeFile(source, [
      '# Machine Metrics',
      '[Commands](docs/commands.md#hud)',
      '[Config](./docs/configuration.mdx)',
      '[Source](src/Main.java)',
      '[External](https://example.com/guide.md)',
      '[Anchor](#features)',
      '![Badge](https://example.com/badge.svg)',
    ].join('\n\n'));
    const output = await DocTransformer.processFile(source, 'index.md', {
      repoId: 'machine-metrics',
      repoType: 'minecraft-mod',
      refName: '1.21.1',
      sourceDocRoot: root,
      destDocDir: path.join(root, 'output'),
      publicAssetDir: path.join(root, 'assets'),
      repoRemoteUrl: 'https://github.com/alikuxac/MachineMetrics.git',
      docLinks: new Map([
        [path.join(root, 'docs/commands.md'), '/mods/machine-metrics/1211-dev/commands/'],
        [path.join(root, 'docs/configuration.mdx'), '/mods/machine-metrics/1211-dev/configuration/'],
      ]),
    });
    const content = await readFile(output, 'utf8');
    assert.ok(content.includes('minecraft mod'));
    assert.ok(content.includes('[Commands](/mods/machine-metrics/1211-dev/commands/#hud)'));
    assert.ok(content.includes('[Config](/mods/machine-metrics/1211-dev/configuration/)'));
    assert.ok(content.includes('[Source](https://github.com/alikuxac/MachineMetrics/blob/1.21.1/src/Main.java)'));
    assert.ok(content.includes('[External](https://example.com/guide.md)'));
    assert.ok(content.includes('[Anchor](#features)'));
    assert.ok(content.includes('![Badge](https://example.com/badge.svg)'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('resolves sibling and parent links from the source page, not the output folder', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'docs-nested-links-'));
  try {
    const source = path.join(root, 'guide.md');
    await writeFile(source, '# Guide\n\n[Setup](./setup.md?mode=server#install)\n\n[Readme](../README.md)');
    const output = await DocTransformer.processFile(source, 'guide.md', {
      repoId: 'demo', refName: 'main', sourceDocRoot: root,
      destDocDir: path.join(root, 'output'), publicAssetDir: path.join(root, 'assets'),
      repoRemoteUrl: 'https://github.com/example/demo.git',
      docLinks: new Map([[path.join(root, 'setup.md'), '/projects/demo/stable/setup/']]),
    });
    const content = await readFile(output, 'utf8');
    assert.ok(content.includes('[Setup](/projects/demo/stable/setup/?mode=server#install)'));
    assert.ok(content.includes('[Readme](https://github.com/example/demo/blob/main/../README.md)'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('generates project metadata without Minecraft keywords for standard projects', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'docs-project-meta-'));
  try {
    const source = path.join(root, 'README.md');
    await writeFile(source, '# Example CLI\n\nA command line tool for managing local projects.');
    const output = await DocTransformer.processFile(source, 'index.md', {
      repoId: 'example-cli', repoType: 'standard', refName: 'main', sourceDocRoot: root,
      destDocDir: path.join(root, 'output'), publicAssetDir: path.join(root, 'assets'),
      repoRemoteUrl: 'https://example.com/example-cli.git',
    });
    const { data } = matter(await readFile(output, 'utf8'));
    const keywords = data.head.find((item: { attrs: { name?: string } }) => item.attrs.name === 'keywords').attrs.content;
    assert.ok(keywords.includes('example-cli'));
    assert.ok(!keywords.includes('minecraft'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
