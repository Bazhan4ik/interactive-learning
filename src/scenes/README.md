# Making scenes

This guide is for whoever makes scenes, human or LLM.

## Scene structure

A scene is a short video with text next to it. The app (`/`) shows the
text on the left and plays the video on the right. A scene is a folder:

- **generated scenes**: `src/scenes/<id>/`. Git-ignored: they stay on the
  machine that generated them, only this guide is in the repository.
- **example scenes**: `src/examples/scenes/<name>/`, committed, the reference
  for authors. Their id is `examples/<name>`.

```
src/examples/scenes/good-morning/
  scene.ts          ← the manifest: title + text + video
  text.md           ← the text (markdown)
  video.scene.ts    ← the video: an animated engine scene
```

```ts
// scene.ts
import { defineVideoScene } from '#scenes';
import text from './text.md?raw';
import video from './video.scene';

export default defineVideoScene({ title: 'Good morning', text, video });
```

Rules:

- The folder name is the scene id (`/?scene=<id>`); an example scene's id
  has the `examples/` prefix (`/?scene=examples/good-morning`).
- A folder has exactly one `.md` and one `.scene.ts`, both used by `scene.ts`
  (tests check).
- **All prose lives in the markdown.** The video has no sentences of
  narration; on-screen text is part of the story (a text message, a "1 hour
  later" card).
- Markdown: paragraphs, `**bold**`, `*italic*`, lists, links. Raw HTML is
  shown as text. Math is LaTeX (`$…$`, `$$…$$`), rendered by KaTeX.

# Writing videos

A video is a `*.scene.ts` file that default-exports `defineScene({...})`
with a `timeline`. Describe it in a header comment (for developers and the
`/dev` page; viewers never see it).

```ts
/**
 * A square turns into a circle, then a label fades in.
 */
import { colors, defineScene, fadeIn, morph, rect, circle, text } from '#engine';

const square = rect({ width: 3, height: 3, color: colors.blue });
const round = circle({ radius: 1.7, color: colors.green });

export default defineScene({
	timeline: { change: 1.5, label: { duration: 0.8, delay: 0.3 }, hold: 1 },
	draw: (ctx) => [
		morph(square, round, ctx.p('change')),
		fadeIn(text({ text: 'round', at: [0, -2.6] }), ctx.p('label'))
	]
});
```

Example: `src/examples/scenes/good-morning/video.scene.ts` (two shots with
hard cuts, a fade to a title card, characters and a chat app). Engine
showcases: `src/examples/*.scene.ts`, e.g. `animation.scene.ts`.

## The model

`draw(ctx)` is called for every frame and returns what to show **right now**,
given:

| `ctx.t`         | time in seconds                                  |
| --------------- | ------------------------------------------------ |
| `ctx.p('name')` | 0→1 progress of a timeline phase (eased)         |
| `ctx.view`      | visible world region (default x −8…8, y −4.5…4.5) |
| `ctx.px(n)`     | n pixels in world units                          |

Never keep variables that change between frames; compute everything from
`ctx`. So any frame can be shown by seeking, and the player's scrubber works.
Return nodes, arrays, or falsy values (`cond && node`) freely.

## Timeline

Name every beat of the story as a phase. Phases run one after another unless
told otherwise; a phase nobody reads is a pause ("hold").

```ts
timeline: {
	intro: 0.8,                            // 0s – 0.8s
	type: { duration: 1.8, delay: 0.3 },   // 0.3s gap first
	caret: { duration: 1, with: 'type' },  // starts together with `type`
	read: 1,                               // a hold: nothing reads it
	toPerson: 1.4
}
```

Effects take a phase's progress: `create` (draw strokes progressively),
`uncreate`, `fadeIn`, `fadeOut`, `grow`, `morph` (any shape into any shape),
`typewrite` (type out text), `stagger` (split one progress among items).
Easings: `linear`, `smooth` (default), `easeIn`, `easeOut`, `easeInOut`,
`thereAndBack`, `backOut` (overshoot, good for "pop"), e.g.
`ctx.p('type', 'linear')`.

Things that go and come back read well as differences of phases:
`ctx.p('putDown') - ctx.p('pullOut')` is 0 → 1 → 0 across both.

## Shots, camera, cuts

- **Hard cuts.** A cut is a zero-length phase (`cutToB: 0`): its progress is
  0 before and 1 from then on. Show one shot at a time:
  `group(ctx.p('cutToB') - ctx.p('cutToA') > 0 ? shotB : shotA)`.
- **Shots side by side, camera pans.** Lay shots out in world space (one
  every 16 units across) and move the whole world:
  `translate(group([shotA, shotB]), [-cameraX, 0])` with
  `cameraX = 16 * (ctx.p('toB') - ctx.p('toA'))`.
- **Fade to black / title cards.** `fadeIn(world, 1 - ctx.p('out') + ctx.p('in'))`
  fades everything; draw the card outside the shot (or camera group) so it stays centred.
- **Close-ups** are framing: draw the figure big, with what's not in shot
  outside `ctx.view`.
- Strokes, text and arrow tips are sized in px: `scale`/`grow` move and
  resize geometry but not line widths or font sizes. To pop text, animate its
  `fontSize` (`fontSize: 70 * ctx.p('pop', 'backOut')`), and pan rather than zoom.

## Vocabulary

- Shapes (`#engine`): `line`, `arrow`, `polyline`, `polygon`, `curve`,
  `parametric`, `circle`, `ellipse`, `arc`, `rect`, `regularPolygon`, `dot`,
  `text`, `group`, `path`, `marker`.
- Transforms: `translate`, `rotate`, `scale`, `withOpacity`, `withStyle`.
- Math: `vec.*` (`add`, `sub`, `scale`, `lerp`, `len`, `rotate`, ...),
  `lerp`, `clamp`, `remap`, `TAU`.
- Objects (`#library`): see the library catalogue (`describeLibrary()`) or
  the `examples/library-gallery` scene on `/dev`. For stories:
  - `stickFigure` posed by hand and foot positions; `face` with an
    `expression` from `expressions` (`happy`, `sad`, `concerned`, ...) or
    `blendExpressions(a, b, t)` to change mood over a phase; `look` for gaze.
    `stickFigureJoints` gives head and shoulder positions (to place things).
  - `chatScreen` (texting app, full screen or on a phone; pop messages in
    with `appear: ctx.p('send', 'backOut')`; an input bar appears with
    `draft`, typed with `typewrite(text, p)`), `phone` and `phoneScreen`
    (a phone's screen area).
- Colours: `colors.blue | red | green | yellow | orange | purple | teal | pink | foreground | muted | faint`.
  The background is dark.

Scene text is plain Unicode, not LaTeX.

## Style

Minimal: outlines, few colours, one idea moving at a time. Every factory
takes one options object with geometry and style together:
`circle({ center: [0, 0], radius: 1, color: colors.blue, fill: 'currentColor', fillOpacity: 0.2 })`.
`color` is the main colour (stroke of shapes, fill of text) and cascades into
groups. `strokeWidth`, `fontSize` and `dash` are in px.

## Checking your work

`npm test` renders every video at several times (`src/scenes.test.ts`) and
checks each scene folder (`src/scene-folders.test.ts`). Open `/?scene=<id>`
to watch the scene, or `/dev?scene=scenes/<id>/video` to see the video next
to its source.
