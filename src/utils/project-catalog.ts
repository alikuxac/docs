import { slug } from 'github-slugger';
import type { RepoConfig } from '../../scripts/types';

interface DocEntry {
  id: string;
  data: { title: string; description?: string };
}

interface CatalogProject {
  id: string;
  name: string;
  href: string;
  description?: string;
  type: RepoConfig['type'];
  versionLabels: string[];
  guide?: { href: string; title: string };
  versionSupport?: string;
}

interface CatalogCategory { name: string; projects: CatalogProject[] }

interface ProjectContext {
  name: string;
  href: string;
  versionLabel?: string;
  versionHref?: string;
  track?: string;
  isDev: boolean;
}

export function buildProjectCatalog(repositories: readonly RepoConfig[], entries: readonly DocEntry[]): CatalogCategory[] {
  const categories = new Map<string, CatalogCategory>();
  for (const repo of repositories) {
    const prefix = `${repo.type === 'minecraft-mod' ? 'mods' : 'projects'}/${repo.id}`;
    const overview = entries.find((entry) => entry.id === prefix);
    if (!overview) continue;
    const versions = repo.type === 'minecraft-mod' ? repo.versions.filter((version) =>
      entries.some((entry) => isWithin(entry.id, `${prefix}/${toDocSlug(version)}`))
    ) : [];
    const stableKey = repo.type === 'minecraft-mod'
      ? toDocSlug(versions[0] ?? '')
      : toDocSlug(repo.branches.stable.subPath ?? 'stable');
    const stableDocs = stableKey ? entries.filter((entry) => isWithin(entry.id, `${prefix}/${stableKey}`)) : [];
    const guide = ['getting_started', 'getting-started', 'quickstart', 'installation', 'configuration', 'config', 'usage', 'gameplay', 'injury_system']
      .map((name) => stableDocs.find((entry) => entry.id.endsWith(`/${name}`)))
      .find(Boolean) ?? stableDocs[0];
    const versionSupport = entries.find((entry) => entry.id === `${prefix}/versions`);
    const categoryName = repo.category ?? (repo.type === 'minecraft-mod' ? 'Minecraft Mods' : 'Projects');
    if (!categories.has(categoryName)) categories.set(categoryName, { name: categoryName, projects: [] });
    categories.get(categoryName)!.projects.push({
      id: repo.id,
      name: repo.name,
      href: `/${prefix}/`,
      description: overview.data.description,
      type: repo.type,
      versionLabels: repo.type === 'minecraft-mod'
        ? versions.map((version) => `Minecraft ${version}`)
        : stableDocs.length ? [repo.branches.stable.displayName] : [],
      guide: guide && { href: `/${guide.id}/`, title: guide.data.title },
      versionSupport: versionSupport && `/${versionSupport.id}/`,
    });
  }
  return [...categories.values()];
}

export function getProjectContext(repositories: readonly RepoConfig[], entryId: string): ProjectContext | undefined {
  const repo = repositories.find((repo) => isWithin(entryId, `${repo.type === 'minecraft-mod' ? 'mods' : 'projects'}/${repo.id}`));
  if (!repo) return undefined;
  const prefix = `${repo.type === 'minecraft-mod' ? 'mods' : 'projects'}/${repo.id}`;
  const context: ProjectContext = { name: repo.name, href: `/${prefix}/`, isDev: false };
  const trackPath = entryId.slice(prefix.length + 1);
  if (repo.type === 'minecraft-mod') {
    const versionKey = trackPath.split('/')[0];
    const version = repo.versions.find((version) => toDocSlug(version) === versionKey?.replace(/-dev$/, ''));
    if (version) {
      context.versionLabel = `Minecraft ${version}`;
      context.isDev = versionKey.endsWith('-dev');
      context.track = context.isDev ? 'Dev preview' : 'Stable';
      if (repo.lifecycle?.length) context.versionHref = `/${prefix}/versions/`;
    }
  } else {
    const dev = repo.branches.development;
    const branch = dev && isWithin(trackPath, toDocSlug(dev.subPath ?? 'dev'))
      ? dev : isWithin(trackPath, toDocSlug(repo.branches.stable.subPath ?? 'stable'))
        ? repo.branches.stable : undefined;
    if (branch) {
      context.versionLabel = branch.displayName;
      context.isDev = branch === dev;
      context.track = context.isDev ? 'Dev preview' : 'Stable';
    }
  }
  return context;
}

function toDocSlug(value: string): string {
  return value.split('/').map((part) => slug(part)).join('/');
}

function isWithin(entryId: string, prefix: string): boolean {
  return entryId === prefix || entryId.startsWith(`${prefix}/`);
}
