// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import mermaid from 'astro-mermaid';
import sitemap from '@astrojs/sitemap';
import starlightSidebarTopics from 'starlight-sidebar-topics';
import starlightLinksValidator from 'starlight-links-validator';
import starlightImageZoom from 'starlight-image-zoom';
import starlightLlmsTxt from 'starlight-llms-txt';
import { unified } from '@astrojs/markdown-remark';
import { remarkAlert } from 'remark-github-blockquote-alert';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import fg from 'fast-glob';
import * as fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadSidebarTopics } from './src/utils/sidebar-loader.ts';
import { docsSeoIntegration, getSerializedSitemapItem } from './src/utils/seo-manager.ts';

const isLinksValidationEnabled = process.env.CHECK_LINKS !== 'false';

/**
 * Cloudflare Rocket Loader rewrites `<script type="module">` into `<script type="<hash>-module">`,
 * breaking dynamic ES module imports such as Starlight Pagefind Search and Web Components on custom domains.
 * Adding `data-cfasync="false"` instructs Cloudflare to leave the scripts untouched.
 *
 * @returns {import('astro').AstroIntegration}
 */
function disableCloudflareRocketLoader() {
	return {
		name: 'disable-cloudflare-rocket-loader',
		hooks: {
			/** @param {{ dir: URL }} options */
			'astro:build:done': async ({ dir }) => {
				const outDir = fileURLToPath(dir);
				const htmlFiles = await fg('**/*.html', { cwd: outDir, absolute: true });
				for (const file of htmlFiles) {
					const content = await fs.readFile(file, 'utf-8');
					const updated = content.replace(/<script\b(?![^>]*\bdata-cfasync=)/gi, '<script data-cfasync="false"');
					if (updated !== content) {
						await fs.writeFile(file, updated, 'utf-8');
					}
				}
			},
		},
	};
}

// https://astro.build/config
export default defineConfig({
	site: 'https://docs.alikuxac.xyz',
	markdown: {
		processor: unified({
			remarkPlugins: [remarkAlert, remarkMath],
			rehypePlugins: [rehypeKatex],
		}),
	},
	vite: {
		build: {
			chunkSizeWarningLimit: 1500,
			rollupOptions: {
				output: {
					manualChunks(id) {
						if (id.includes('node_modules/mermaid')) return 'mermaid-vendor';
					},
				},
			},
		},
	},
	integrations: [
		mermaid({
			theme: 'neutral',
			autoTheme: true,
			enableLog: false,
			mermaidConfig: {
				fontFamily: 'var(--sl-font)',
				flowchart: {
					curve: 'basis',
					htmlLabels: true,
					useMaxWidth: false,
				},
				sequence: {
					mirrorActors: false,
					useMaxWidth: false,
				},
				class: {
					useMaxWidth: false,
				},
				state: {
					useMaxWidth: false,
				},
				er: {
					useMaxWidth: false,
				},
			},
		}),
		starlight({
			title: 'Alikuxac Docs',
			description: 'Guides, configuration, and references for projects by Alikuxac. Browse documentation by category and project.',
			logo: { src: './public/favicon.svg', alt: '', replacesTitle: false },
			customCss: [
				'./src/styles/custom.css',
				'remark-github-blockquote-alert/alert.css',
				'katex/dist/katex.min.css',
			],
			components: {
				PageTitle: './src/components/PageTitle.astro',
				ThemeProvider: './src/components/ThemeProvider.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
				Pagination: './src/components/Pagination.astro',
				Sidebar: './src/components/Sidebar.astro',
			},
			head: [
				{
					tag: 'link',
					attrs: {
						rel: 'alternate',
						type: 'application/rss+xml',
						title: 'Alikuxac Documentation Updates',
						href: '/rss.xml',
					},
				},
				...(process.env.PUBLIC_GOOGLE_SITE_VERIFICATION
					? [
							{
								tag: 'meta',
								attrs: {
									name: 'google-site-verification',
									content: process.env.PUBLIC_GOOGLE_SITE_VERIFICATION,
								},
							},
						]
					: []),
				...(process.env.PUBLIC_BING_SITE_VERIFICATION
					? [
							{
								tag: 'meta',
								attrs: {
									name: 'msvalidate.01',
									content: process.env.PUBLIC_BING_SITE_VERIFICATION,
								},
							},
						]
					: []),
			],
			social: [
				{ icon: 'external', label: 'alikuxac.xyz', href: 'https://alikuxac.xyz' },
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/alikuxac' },
			],
			plugins: [
				starlightSidebarTopics(loadSidebarTopics(), {
					exclude: ['/'],
				}),
				starlightImageZoom({
					showCaptions: true,
				}),
				...(isLinksValidationEnabled
					? [
							starlightLinksValidator({
								errorOnInvalidHashes: true,
								errorOnRelativeLinks: false,
								failOnError: true,
							}),
						]
					: []),
				starlightLlmsTxt({
					projectName: 'Alikuxac Documentation Portal',
					description: 'Guides, configuration, and references for Alikuxac projects, organized by category.',
					details: `
Key Portal Specifications:
- Projects are organized by category, with their own guides and references.
- Documentation may target releases, stable branches, or development previews.
- Minecraft mod guides include Minecraft version and loader compatibility where applicable.
- Synchronized with active Git repositories and release tags.
					`.trim(),
					promote: ['about*', '**/index*', '**/getting*', '**/configuration*', '**/versions*'],
					customSets: [
						{
							label: 'Core Overview & Guidelines',
							paths: ['about*', 'index*'],
							description: 'General project overview and getting started guides',
						},
					],
					exclude: ['404*', '_llms-txt/**'],
				}),
			],
		}),
		docsSeoIntegration(),
		sitemap({
			filter: (page) => !page.includes('/404') && !page.includes('/_llms-txt'),
			serialize: (item) => getSerializedSitemapItem(item),
		}),
		disableCloudflareRocketLoader(),
	],
}
);
