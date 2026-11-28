/** The MCP server end to end, over HTTP as Claude talks to `/mcp`. */
import { RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { afterAll, describe, expect, it } from 'vitest';
import vectorAddition from '../../examples/vector-addition.scene.ts?raw';
import { createMcpServer } from './server';

const handler = createMcpHandler(() => createMcpServer());
const clients: Client[] = [];

async function connect(mode: 'legacy' | 'auto') {
	const client = new Client({ name: 'test', version: '0' }, { versionNegotiation: { mode } });
	const transport = new StreamableHTTPClientTransport(new URL('http://localhost/mcp'), {
		fetch: (url, init) => handler.fetch(new Request(url, init))
	});
	await client.connect(transport);
	clients.push(client);
	return client;
}

afterAll(async () => {
	await Promise.all(clients.map((c) => c.close()));
});

const textOf = (result: { content?: unknown }) =>
	(result.content as { type: string; text?: string }[]).map((c) => c.text ?? '').join('\n');

// 'legacy' is the 2025 handshake claude.ai uses; 'auto' negotiates the newest protocol.
for (const mode of ['legacy', 'auto'] as const) {
	describe(`MCP server (${mode} protocol)`, () => {
		it('lists the tools and links show_scene to its view', async () => {
			const client = await connect(mode);
			const { tools } = await client.listTools();
			expect(tools.map((t) => t.name).sort()).toEqual(['read_me', 'show_scene']);
			const show = tools.find((t) => t.name === 'show_scene');
			expect(show?._meta).toMatchObject({ ui: { resourceUri: 'ui://learn/scene-view.html' } });
		});

		it('serves the view as one self-contained HTML file', async () => {
			const client = await connect(mode);
			const { contents } = await client.readResource({ uri: 'ui://learn/scene-view.html' });
			const [view] = contents as { mimeType: string; text: string }[];
			expect(view.mimeType).toBe(RESOURCE_MIME_TYPE);
			expect(view.text).toMatch(/^<!doctype html>/i);
			// The host's CSP allows no external scripts or styles.
			expect(view.text).not.toMatch(/<script[^>]+src=|<link[^>]+stylesheet/);
		});

		it('read_me returns the guide with the library and examples', async () => {
			const client = await connect(mode);
			const text = textOf(await client.callTool({ name: 'read_me', arguments: {} }));
			expect(text).toContain('# Writing scenes');
			expect(text).toContain('### vector (math)');
			// exact engine signatures, so option names (`f`, `range`) are not guessed
			expect(text).toMatch(/export function parametric\(\s*opts: \{ f: .*range/);
			expect(text).toContain('vector-addition.scene.ts');
			expect(text).not.toContain('## Checking your work');
		});

		it('show_scene returns compiled code for the view and a summary for Claude', async () => {
			const client = await connect(mode);
			const result = await client.callTool({ name: 'show_scene', arguments: { code: vectorAddition } });
			expect(result.isError).toBeFalsy();
			expect(textOf(result)).toMatch(/shown to the user[\s\S]*Draggable: a, b/);
			expect((result.structuredContent as { js: string }).js).toContain("require('#engine')");
		});

		it('show_scene explains what to fix', async () => {
			const client = await connect(mode);
			const result = await client.callTool({
				name: 'show_scene',
				arguments: { code: `import { defineScene, circle } from '#engine';\nexport default defineScene({ draw: () => circle({ radius: radius }) });` }
			});
			expect(result.isError).toBe(true);
			expect(result.structuredContent).toBeUndefined();
			expect(textOf(result)).toMatch(/NOT shown[\s\S]*radius.*not defined.*\(line 2\)/);
		});
	});
}
