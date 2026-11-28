/**
 * The scene-authoring guide `read_me` returns to Claude in a chat. Built from
 * the same sources lesson authors use, so it never drifts from the engine:
 * the "Writing scenes" half of `src/lessons/README.md`, the engine's own
 * signatures, the library catalogue and the engine's example scenes.
 */
import { describeLibrary } from '#library/catalog';
import lessonsReadme from '../../lessons/README.md?raw';
import effectsSource from '../engine/animation/effects.ts?raw';
import constraintsSource from '../engine/interaction/constraints.ts?raw';
import vecSource from '../engine/math/vec.ts?raw';
import shapesSource from '../engine/nodes/shapes.ts?raw';
import styleSource from '../engine/style/style.ts?raw';
import { importsOnlySceneModules } from './module';

const examples = import.meta.glob<string>('/src/examples/*.scene.ts', { query: '?raw', import: 'default', eager: true });

const CHAT_RULES = `# Interactive scenes in chat

\`show_scene\` draws an interactive, possibly animated diagram inline in the
chat, with this app's own engine. You send one TypeScript module as \`code\`:

- Import only from \`#engine\` (shapes, animation, maths, colours) and
  \`#library\` (the objects listed below).
- \`export default defineScene({...})\`.
- The server runs the code and checks it at several times. It replies with
  a summary (labels, draggable handles, checks) or with problems; fix them
  and call \`show_scene\` again with the whole corrected module.
- The scene shows labels and live values only. The explanation goes in your
  message, and names what the scene shows and what the reader can do
  ("drag the yellow tip of **a**", "press play").
- One idea per scene. Several small scenes in a conversation beat one
  crowded one.
- The background is dark: use \`colors.*\`, never black.

The rest of this guide is shared with lesson authors of the app: ignore what
it says about lesson files, header comments, \`/dev\` and \`npm test\`.`;

/** "# Writing scenes" up to "## Checking your work" (which is about the repository). */
function scenesGuide(): string {
	const start = lessonsReadme.indexOf('# Writing scenes');
	const end = lessonsReadme.indexOf('## Checking your work');
	if (start < 0 || end < start) throw new Error('src/lessons/README.md: expected "# Writing scenes" followed by "## Checking your work".');
	return lessonsReadme.slice(start, end).trim();
}

const JSDOC = String.raw`(\/\*\*(?:(?!\*\/)[\s\S])*\*\/\s*)?`;

/** End of the parenthesised list that opens at `source[open]`. */
function closingParen(source: string, open: number): number {
	let depth = 0;
	for (let i = open; i < source.length; i++) {
		if (source[i] === '(') depth++;
		else if (source[i] === ')' && --depth === 0) return i + 1;
	}
	return source.length;
}

/**
 * JSDoc + signature (no body) of every exported function in a source file:
 * `export function f(...): T` and `export const f = (...): T => ...`.
 */
function signatures(source: string): string {
	const out: string[] = [];
	for (const m of source.matchAll(new RegExp(`${JSDOC}export (function \\w+|const \\w+ =)\\s*`, 'g'))) {
		const open = m.index + m[0].length;
		if (source[open] !== '(') continue; // not a function (e.g. `export const constraints = {...}`)
		const close = closingParen(source, open);
		const rest = source.slice(close);
		const end = m[2].startsWith('function') ? rest.search(/\s*\{/) : rest.indexOf('=>');
		out.push(source.slice(m.index, close + end).trim());
	}
	return out.join('\n\n');
}

/** The named interfaces in a source file, with their JSDoc. */
function interfaces(source: string, ...names: string[]): string {
	return names
		.map((name) => {
			const m = new RegExp(`${JSDOC}(?:export )?interface ${name}\\b[\\s\\S]*?\\n\\}`).exec(source);
			if (!m) throw new Error(`reference.ts: interface ${name} not found in the engine source`);
			return m[0].trim();
		})
		.join('\n\n');
}

const ts = (code: string) => `\`\`\`ts\n${code}\n\`\`\``;

/** Exact signatures of the `#engine` vocabulary, so option names never have to be guessed. */
function engineApi(): string {
	return [
		'# Engine API (`#engine`)',
		'Signatures from the engine source. Every factory takes ONE options object: its own fields plus `NodeOptions` (style, `id`, `opacity`, `transform`).',
		ts(`${interfaces(styleSource, 'StyleProps')}\n\n${interfaces(shapesSource, 'NodeOptions', 'TipOptions')}`),
		'## Shapes',
		ts(signatures(shapesSource)),
		'## Animation effects',
		ts(signatures(effectsSource)),
		'## Drag constraints (use as `constraints.snapToGrid(0.5)`)',
		ts(signatures(constraintsSource)),
		'## Vectors (use as `vec.add(a, b)`; a `Vec2` is `[x, y]`)',
		ts(signatures(vecSource))
	].join('\n\n');
}

/** Examples a chat scene could have written: they import only `#engine` and `#library`. */
function exampleScenes(): string {
	return Object.entries(examples)
		.filter(([, source]) => importsOnlySceneModules(source))
		.map(([file, source]) => `### ${file.replace('/src/examples/', '')}\n\n\`\`\`ts\n${source.trim()}\n\`\`\``)
		.join('\n\n');
}

export function sceneReference(): string {
	return [CHAT_RULES, scenesGuide(), engineApi(), `# Library objects (\`#library\`)\n\n${describeLibrary()}`, `# Example scenes\n\n${exampleScenes()}`].join('\n\n');
}
