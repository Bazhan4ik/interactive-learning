/**
 * A minimal MCP Apps host for `/dev/mcp`: calls `show_scene` on this app's own
 * `/mcp` endpoint and gets the view, like Claude does, so scenes and the view
 * can be tried without connecting Claude.
 */
import { Client, StreamableHTTPClientTransport, type CallToolResult } from '@modelcontextprotocol/client';

/** The CSP the MCP Apps spec makes hosts apply to views that declare no `csp` (no eval, no WebAssembly). */
export const DEFAULT_VIEW_CSP =
	"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data:; connect-src 'none';";

export interface ShowSceneRun {
	args: { code: string };
	result: CallToolResult;
	/** The view's HTML, with `DEFAULT_VIEW_CSP` applied. */
	html: string;
}

export async function showScene(code: string): Promise<ShowSceneRun> {
	const client = new Client({ name: 'learn-dev-host', version: '0' });
	await client.connect(new StreamableHTTPClientTransport(new URL('/mcp', location.href)));
	try {
		const result = (await client.callTool({ name: 'show_scene', arguments: { code } })) as CallToolResult;
		const { contents } = await client.readResource({ uri: 'ui://learn/scene-view.html' });
		const view = contents[0];
		if (!view || !('text' in view)) throw new Error('ui://learn/scene-view.html returned no HTML');
		const csp = `<meta http-equiv="Content-Security-Policy" content="${DEFAULT_VIEW_CSP}">`;
		return { args: { code }, result, html: view.text.replace(/<head[^>]*>/i, (head) => head + csp) };
	} finally {
		await client.close();
	}
}
