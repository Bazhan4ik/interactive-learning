/**
 * Runs a lesson from its source files, without Vite: the lesson player's way
 * to show lessons from a folder on the learner's machine (`folder.svelte.ts`).
 *
 * Each `.ts`/`.js` file is compiled to CommonJS by sucrase (types stripped,
 * not checked; line numbers kept) and run with a `require` that resolves what
 * lessons import: `#engine`, `#library`, `#lesson`, other files of the folder,
 * and `./text.md?raw`. The code runs in the page itself, like lessons Vite
 * bundles: only open folders you trust.
 */
import * as engine from '#engine';
import * as library from '#library';
import * as lessonApi from '#lesson';
import { transform } from 'sucrase';
import { isLesson, type Lesson } from '../lesson';

/** Path relative to the lesson folder (`lesson.ts`, `2-addition.md`, `data/rows.ts`) → file text. */
export type LessonFiles = ReadonlyMap<string, string>;

const packages: Record<string, unknown> = { '#engine': engine, '#library': library, '#lesson': lessonApi };

type Exports = Record<string, unknown>;

/** `a/b.ts` + `../c` → `c`; null if it leaves the folder. */
function resolve(from: string, spec: string): string | null {
	const parts = from.split('/').slice(0, -1);
	for (const part of spec.split('/')) {
		if (part === '..') {
			if (parts.length === 0) return null;
			parts.pop();
		} else if (part !== '.' && part !== '') parts.push(part);
	}
	return parts.join('/');
}

/** Errors are prefixed once, with the innermost file whose code threw. */
const located = new WeakSet<Error>();
function locate(error: unknown, where: string): Error {
	if (error instanceof Error && located.has(error)) return error;
	const message = error instanceof Error ? error.message : String(error);
	const wrapped = new Error(`${where}: ${message}`, { cause: error });
	located.add(wrapped);
	return wrapped;
}

/**
 * Runs `lesson.ts` of the lesson `id` and returns what it default-exports.
 * Throws an error naming the file (and line, for syntax errors) on failure.
 */
export function runLesson(id: string, files: LessonFiles): Lesson {
	const cache = new Map<string, { exports: Exports }>();

	function load(path: string): Exports {
		const cached = cache.get(path);
		if (cached) return cached.exports; // also ends import cycles
		const module = { exports: {} as Exports };
		cache.set(path, module);

		let js: string;
		try {
			js = transform(files.get(path)!, {
				transforms: ['typescript', 'imports'],
				disableESTransforms: true,
				production: true,
				filePath: path
			}).code;
		} catch (e) {
			throw locate(e instanceof Error ? new Error(`syntax error: ${e.message} (line:column)`) : e, path);
		}
		try {
			// sourceURL names the file in stack traces and the browser's devtools.
			const run = new Function('exports', 'require', 'module', `${js}\n//# sourceURL=lessons/${id}/${path}`);
			run(module.exports, (spec: string) => requireFrom(path, spec), module);
		} catch (e) {
			throw locate(e, path);
		}
		return module.exports;
	}

	function requireFrom(from: string, spec: string): unknown {
		if (spec in packages) return packages[spec];
		if (!spec.startsWith('.')) {
			throw new Error(`can't import '${spec}': lessons import only '#engine', '#library', '#lesson' and files of their folder ('./...').`);
		}
		const [rel, query] = spec.split('?');
		const path = resolve(from, rel);
		if (path === null) throw new Error(`can't import '${spec}': it is outside the lesson folder. Move the file into the folder.`);

		if (query === 'raw') {
			const text = files.get(path);
			if (text === undefined) throw new Error(`can't import '${spec}': there is no file ${path} in the lesson folder.`);
			return { __esModule: true, default: text };
		}
		if (query !== undefined) throw new Error(`can't import '${spec}': the only import query lessons can use is '?raw' (for .md files).`);
		if (path.endsWith('.md')) throw new Error(`can't import '${spec}': import markdown as text with '${spec}?raw'.`);

		const candidates = [path, `${path}.ts`, `${path}.js`, `${path}/index.ts`];
		const found = candidates.find((c) => /\.[jt]s$/.test(c) && files.has(c));
		if (!found) throw new Error(`can't import '${spec}': none of ${candidates.join(', ')} is in the lesson folder.`);
		return load(found);
	}

	if (!files.has('lesson.ts')) throw new Error(`lesson "${id}" has no lesson.ts`);
	const manifest = load('lesson.ts');
	if (!isLesson(manifest.default)) throw new Error('lesson.ts must `export default defineLesson({...})`');
	return manifest.default;
}
