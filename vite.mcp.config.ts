/**
 * Builds the two bundles the MCP server (`src/lib/mcp/`) serves, into
 * `src/lib/mcp/generated/` (git-ignored). Run with `npm run build:mcp`.
 *
 *   --mode view     the chat iframe: one self-contained HTML file (the host
 *                   loads nothing else from us)
 *   --mode sandbox  engine + library + checks as one script for QuickJS
 */
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const mcp = decodeURIComponent(new URL('./src/lib/mcp/', import.meta.url).pathname);

export default defineConfig(({ mode }) => {
	if (mode === 'sandbox') {
		return {
			publicDir: false,
			build: {
				lib: { entry: `${mcp}sandbox-entry.ts`, formats: ['iife'], name: 'learnSandbox', fileName: () => 'sandbox.js' },
				outDir: `${mcp}generated`,
				emptyOutDir: false,
				target: 'es2022'
			}
		};
	}
	if (mode === 'view') {
		return {
			root: `${mcp}view`,
			publicDir: false,
			plugins: [svelte({ compilerOptions: { runes: true } }), viteSingleFile()],
			build: { outDir: `${mcp}generated/view`, emptyOutDir: true, target: 'es2022' }
		};
	}
	throw new Error(`vite.mcp.config.ts: unknown --mode "${mode}", use "view" or "sandbox".`);
});
