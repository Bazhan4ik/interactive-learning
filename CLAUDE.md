# video engine

Web app for generated videos: an LLM writes short videos **as code**, and the
engine animates them. The app plays **scenes**: each scene is a title, a
markdown text (left) and a video (right). A video is an engine scene driven
by a timeline (simple shapes, text, characters, transitions). Videos play
on the web; there is no export to video files yet. `/` plays scenes, `/dev`
is the engine test bench. Deployed on Vercel.

## Commands

Requires Node ≥ 22.17 (`nvm use`, see `.nvmrc`).

- `npm run dev` — dev server; scenes at `/`, engine test bench at `/dev`
- `npm test` — vitest (engine units, library contracts, every video and scene folder)
- `npm run check` — svelte-check / TypeScript

## Layout

| path                   | what                                                         | changes                |
| ---------------------- | ------------------------------------------------------------ | ---------------------- |
| `src/lib/engine/`      | core engine: geometry, nodes, animation, compile, renderers  | rarely; stable         |
| `src/lib/library/`     | reusable objects (`stickFigure`, `face`, `phone`, `axes`...) | often; additive        |
| `src/lib/scenes/`      | scene model, registry, markdown + KaTeX, `ScenePage`         |                        |
| `src/scenes/<id>/`     | generated scenes: `scene.ts` + `text.md` + `video.scene.ts`  | generated; git-ignored |
| `src/examples/`        | engine showcase scenes (`*.scene.ts`), reference for authors |                        |
| `src/examples/scenes/` | example scenes (id `examples/<name>`), reference for authors | committed              |
| `src/lib/dev/`         | helpers for the `/dev` page                                  |                        |
| `src/routes/`          | `/` scene player, `/dev` test bench                          |                        |

Read `src/lib/engine/README.md`, `src/lib/library/README.md` and
`src/scenes/README.md` (how to make scenes and write videos) before working
in those areas.

## Dependency direction

`scenes → library → engine`, and `scenes → scene model → engine`. Never
the reverse. Scenes and library import only the public APIs:

- `#engine` — `src/lib/engine/index.ts`
- `#engine/svelte` — Svelte views (`SceneView`, `FrameSvg`)
- `#library` — `src/lib/library/index.ts`; `#library/catalog` for metadata
- `#scenes` — `src/lib/scenes/index.ts` (`defineVideoScene`)

Aliases are Node subpath imports in `package.json` (SvelteKit 3 has no
`$lib`). Wildcard aliases need the extension: `#lib/dev/scenes.ts`.

## Naming

"Scene" means two things: the app-level **scene** (`defineVideoScene`: title +
text + video, a folder) and the engine **scene** (`defineScene`, a
`*.scene.ts` file), which is the scene's video.

## Conventions

- Svelte 5 runes only. Run the Svelte MCP autofixer on `.svelte` files.
- Videos are pure: `draw(ctx)` depends only on `ctx.state` and `ctx.t`.
- Video files are `*.scene.ts`, have no title/description (header comment
  instead), and contain no narration; prose lives in the scene's markdown.
- Library objects are general and composable: parametrise behaviour with data
  (a `face` takes an `Expression`, not a `concernedFace`); presets are data.
- `import.meta.glob` needs inline literal patterns (not variables).
- Nodes, paths and state are immutable plain data; helpers return new values.
- Every factory takes a single options object (geometry + style + `id`/`opacity`/`transform`).
- Errors explain where and how to fix (they are read by LLMs that must fix their own code).
- New library objects and scenes are covered by existing generic tests; add
  unit tests for new engine behaviour next to the file (`*.test.ts`).
