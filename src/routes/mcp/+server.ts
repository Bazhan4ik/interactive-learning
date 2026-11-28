/**
 * MCP endpoint (Streamable HTTP, stateless): add `https://<host>/mcp` as a
 * custom connector in Claude. See `src/lib/mcp/README.md`.
 */
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createMcpServer } from '#lib/mcp/server.ts';
import type { RequestHandler } from './$types';

const handler = createMcpHandler(() => createMcpServer());

export const POST: RequestHandler = ({ request }) => handler.fetch(request);
export const GET: RequestHandler = ({ request }) => handler.fetch(request);
export const DELETE: RequestHandler = ({ request }) => handler.fetch(request);
