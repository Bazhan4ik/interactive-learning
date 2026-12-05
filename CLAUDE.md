# learn

Web app for interactive learning: a user describes what they want to learn,
an LLM writes a lesson plan and lessons **as code**, and the code renders
interactive diagrams. A lesson is a topic split into sections; each section is
markdown + LaTeX text (left), an optional scene (right) and an optional quiz.
`/` is the home page, `/learn` lists lessons and `/learn/<id>` plays one,
`/dev` is the engine test bench, `/mcp` is an MCP server that lets Claude show
scenes inline in a chat. Deployed on Vercel; generated lessons aren't
deployed, so in Chrome the app opens a local lessons folder and compiles and
runs it in the browser (`src/lib/lesson/local/`).

## Commands

Requires Node ≥ 22.17 (`nvm use`, see `.nvmrc`).

- `npm run dev` — dev server; lessons at `/learn`, engine test bench at `/dev`, MCP test host at `/dev/mcp`
- `npm test` — vitest (engine units, library contracts, every scene and lesson, MCP server)
- `npm run build:mcp` — bundles the MCP view and sandbox (run by `dev`, `build` and `test`)
- `npm run check` — svelte-check / TypeScript

## Layout

| path                    | what                                                             | changes                |
| ----------------------- | ---------------------------------------------------------------- | ---------------------- |
| `src/lib/engine/`       | core engine: geometry, nodes, animation, compile, renderers      | rarely; stable         |
| `src/lib/library/`      | reusable objects (`spring`, `axes`, `vector`, ...)               | often; additive        |
| `src/lib/lesson/`       | lesson model, markdown + KaTeX, quiz (`quiz/`), `LessonView`     |                        |
| `src/lessons/<id>/`     | generated lessons: `lesson.ts` + `N-name.md` + `N-name.scene.ts` | generated; git-ignored |
| `src/examples/`         | engine showcase scenes (`*.scene.ts`), reference for authors     |                        |
| `src/examples/lessons/` | example lessons (id `examples/<name>`), reference for authors    | committed              |
| `src/lib/mcp/`          | MCP server: scenes in Claude chats (`/mcp`)                      |                        |
| `src/lib/dev/`          | helpers for the `/dev` pages                                     |                        |
| `src/routes/`           | `/` home, `/learn` lessons, `/dev` test bench, `/mcp` endpoint   |                        |

Read `src/lib/engine/README.md`, `src/lib/library/README.md`,
`src/lessons/README.md` and `src/lib/mcp/README.md` before working in those
areas. The MCP guide Claude reads is built from the lessons README, the
engine source and the library catalogue, so keep those accurate.

## Dependency direction

`lessons → library → engine`, and `lessons → lesson model → engine`. Never
the reverse. Lessons and library import only the public APIs:

- `#engine` — `src/lib/engine/index.ts`
- `#engine/svelte` — Svelte views (`SceneView`, `FrameSvg`)
- `#library` — `src/lib/library/index.ts`; `#library/catalog` for metadata
- `#lesson` — `src/lib/lesson/index.ts` (`defineLesson`)

Aliases are Node subpath imports in `package.json` (SvelteKit 3 has no
`$lib`). Wildcard aliases need the extension: `#lib/dev/scenes.ts`.

## Conventions

- Svelte 5 runes only. Run the Svelte MCP autofixer on `.svelte` files.
- Scenes are pure: `draw(ctx)` depends only on `ctx.state` and `ctx.t`.
- Scene files are `*.scene.ts`, have no title/description (header comment
  instead), and contain no prose; learner-facing text lives in lesson markdown.
- All math in lesson text and quizzes is LaTeX (`$…$`, `$$…$$`); use `String.raw` in `.ts` strings.
- Quiz results live in a `QuizResults` store provided via Svelte context from the
  root layout (never a module singleton: the server would share it between users).
- `import.meta.glob` needs inline literal patterns (not variables).
- Nodes, paths and state are immutable plain data; helpers return new values.
- Every factory takes a single options object (geometry + style + `id`/`opacity`/`transform`).
- Errors explain where and how to fix (they are read by LLMs that must fix their own code).
- New library objects and lessons are covered by existing generic tests; add
  unit tests for new engine behaviour next to the file (`*.test.ts`).
