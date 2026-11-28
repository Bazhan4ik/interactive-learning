# MCP server: scenes in Claude chats

`/mcp` is an MCP server (Streamable HTTP, stateless) that lets Claude draw
this engine's interactive scenes inline in a chat, as an
[MCP App](https://github.com/modelcontextprotocol/ext-apps). Add
`https://<host>/mcp` as a custom connector in Claude.

```
Claude ── read_me ──────────────► guide: scene rules, engine signatures, library, examples
       ── show_scene({ code }) ─► compile (sucrase) → run + check in QuickJS
       ◄── summary text (for Claude) + compiled JS (structuredContent, for the view only)
host  ── loads ui://learn/scene-view.html in a sandboxed iframe, passes it the result
view  ── runs the JS with Sval → SceneView (same player as lessons: drag, play, scrub)
```

## Why two interpreters

- **Server: QuickJS (WebAssembly).** Anyone who can reach `/mcp` can send
  code, so it never runs in Node. Each call gets a fresh QuickJS runtime
  with a memory limit and a deadline (`sandbox.ts`), and no access to the
  file system, network or `process`.
- **View: Sval (an interpreter written in JS).** Chat hosts load views under
  `script-src 'self' 'unsafe-inline'`: no `eval`, no `new Function`, no
  WebAssembly. Only the scene's own code is interpreted; the engine and
  library it calls run natively.

`view/run.test.ts` checks that every example scene passes the sandbox check
and draws exactly the same in Sval as natively.

## Files

| file               | what                                                              |
| ------------------ | ----------------------------------------------------------------- |
| `server.ts`        | tools, the view resource, what Claude is told                     |
| `reference.ts`     | the `read_me` guide, built from the READMEs and engine source     |
| `compile.ts`       | TypeScript module → CommonJS (types stripped, lines kept)         |
| `module.ts`        | `require`/`exports` for scene code (shared by sandbox and view)   |
| `check.ts`         | renders at sampled times, reports problems + a summary            |
| `sandbox*.ts`      | QuickJS host (`sandbox.ts`) and the bundle that runs inside it    |
| `view/`            | the iframe app (Svelte), built into one self-contained HTML file  |
| `generated/`       | built by `npm run build:mcp` (git-ignored; `dev`/`build`/`test` run it) |

The route is `src/routes/mcp/+server.ts`. `/dev/mcp` is a local test host:
it calls `show_scene` on this app's `/mcp` and shows the view in an iframe
under the hosts' default CSP, next to the text Claude gets back.

## Testing

- `npm test` covers the sandbox, both interpreters and the server over HTTP.
- `npm run dev`, then open `/dev/mcp` to try scenes and the view by hand.
- `npx @modelcontextprotocol/inspector --cli http://localhost:5173/mcp --transport http --method tools/list`
  talks to the server like a client.
- In Claude: deploy (Vercel), then add `https://<production host>/mcp` as a
  custom connector with no sign-in. Preview deployments are behind Vercel's
  login and Claude can't reach them.
