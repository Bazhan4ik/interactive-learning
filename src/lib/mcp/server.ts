/**
 * The MCP server behind `/mcp`: lets Claude (in claude.ai, Claude Desktop, ...)
 * draw interactive scenes inline in a chat, as an MCP App.
 *
 *   read_me     the authoring guide (`reference.ts`)
 *   show_scene  compile + check the code in the sandbox, then the host shows
 *               the view (`view/`), which runs the compiled code and plays it
 *
 * A fresh server is created per request (stateless), so it runs as is on
 * serverless hosts like Vercel.
 */
import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import { McpServer, type CallToolResult } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { SceneSummary } from './check';
import { compileScene } from './compile';
import { sceneReference } from './reference';
import { validateInSandbox } from './sandbox';

const VIEW_URI = 'ui://learn/scene-view.html';

// A glob instead of a plain import so a missing build gives a clear error.
const views = import.meta.glob<string>('./generated/view/index.html', { query: '?raw', import: 'default', eager: true });

const INSTRUCTIONS = `Draws interactive, animated diagrams (maths, physics, computer science) inline in the chat. Scenes are code for this app's own engine: call read_me once per conversation before your first show_scene.`;

const text = (t: string) => ({ type: 'text' as const, text: t });

function describeSummary(s: SceneSummary): string {
	const quote = (xs: string[]) => xs.map((x) => JSON.stringify(x)).join(', ');
	return [
		`The scene is shown to the user (${s.size[0]}×${s.size[1]} px, ${s.primitives} shapes).`,
		s.duration > 0
			? `Animated: ${+s.duration.toFixed(2)}s${s.loop ? ', looping' : ''}${s.phases.length ? `, phases ${s.phases.join(' → ')}` : ''}. The user can play, pause and scrub it.`
			: 'Static (no animation).',
		s.handles.length ? `Draggable: ${s.handles.join(', ')}.` : 'Nothing is draggable.',
		Object.keys(s.checks).length
			? `Checks at the initial state: ${Object.entries(s.checks).map(([k, v]) => `${k}=${v}`).join(', ')}.`
			: '',
		s.texts.length ? `Labels at the end: ${quote(s.texts.slice(0, 40))}${s.texts.length > 40 ? ', …' : ''}.` : 'No text labels.'
	]
		.filter(Boolean)
		.join('\n');
}

async function showScene(code: string): Promise<CallToolResult> {
	const fail = (problems: string[]): CallToolResult => ({
		isError: true,
		content: [
			text(
				`The scene was NOT shown. Fix ${problems.length > 1 ? 'these problems' : 'this problem'} and call show_scene again with the whole corrected module:\n` +
					problems.map((p) => `- ${p}`).join('\n')
			)
		]
	});

	let js: string;
	try {
		js = compileScene(code);
	} catch (e) {
		return fail([e instanceof Error ? e.message : String(e)]);
	}
	const result = await validateInSandbox(js);
	if (!result.ok) return fail([result.error]);
	if (result.problems.length) return fail(result.problems);
	// `structuredContent` goes to the view only, not into Claude's context.
	return { content: [text(describeSummary(result.summary))], structuredContent: { js } };
}

export function createMcpServer(): McpServer {
	const server = new McpServer({ name: 'learn', version: '0.1.0' }, { instructions: INSTRUCTIONS });

	server.registerTool(
		'read_me',
		{
			title: 'Scene guide',
			description:
				'Returns the guide for writing scenes: the module format, the engine API, the object library and example scenes. Call it once per conversation, before the first show_scene.',
			annotations: { readOnlyHint: true }
		},
		() => ({ content: [text(sceneReference())] })
	);

	registerAppTool(
		server,
		'show_scene',
		{
			title: 'Show scene',
			description:
				'Shows an interactive (draggable, animated) diagram inline in the chat. `code` is a TypeScript module that imports from "#engine" and "#library" and does `export default defineScene({...})`; read the guide with read_me first. The code is checked on the server: on errors nothing is shown, so fix them and call again. Explanations go in your message; the scene only has labels.',
			inputSchema: z.object({
				code: z.string().min(1).max(100_000).describe('The whole scene module (TypeScript).')
			}),
			annotations: { readOnlyHint: true },
			_meta: { ui: { resourceUri: VIEW_URI } }
		},
		({ code }) => showScene(code)
	);

	registerAppResource(server, 'Scene view', VIEW_URI, { description: 'Plays a scene sent to show_scene.' }, async () => {
		const html = views['./generated/view/index.html'];
		if (!html) throw new Error('src/lib/mcp/generated/view/index.html is missing: run `npm run build:mcp`.');
		return { contents: [{ uri: VIEW_URI, mimeType: RESOURCE_MIME_TYPE, text: html, _meta: { ui: { prefersBorder: false } } }] };
	});

	return server;
}
