import { describe, expect, it } from 'vitest';
import { isLesson, type Lesson } from '#lesson';
import { runLesson, type LessonFiles } from './run';

// Every lesson as source text and as Vite builds it; running the text must give the same lesson.
const sources = import.meta.glob<string>(['/src/lessons/*/**/*.{ts,md}', '/src/examples/lessons/*/**/*.{ts,md}'], {
	eager: true,
	query: '?raw',
	import: 'default'
});
const built = import.meta.glob<{ default: unknown }>(['/src/lessons/*/lesson.ts', '/src/examples/lessons/*/lesson.ts'], {
	eager: true
});

/** `/src/lessons/<id>/lesson.ts` → files of that folder, by path relative to it. */
function folderFiles(manifest: string): LessonFiles {
	const dir = manifest.slice(0, -'lesson.ts'.length);
	return new Map(
		Object.entries(sources)
			.filter(([file]) => file.startsWith(dir))
			.map(([file, text]) => [file.slice(dir.length), text])
	);
}

/** The lesson's data; JSON drops functions, which are equal code but different objects. */
const shape = (lesson: Lesson) => JSON.parse(JSON.stringify(lesson));

describe('runLesson', () => {
	for (const [manifest, mod] of Object.entries(built)) {
		it(`runs ${manifest} from source like Vite does`, () => {
			const lesson = runLesson('test', folderFiles(manifest));
			expect(isLesson(mod.default)).toBe(true);
			expect(lesson.title).toBe((mod.default as Lesson).title);
			expect(shape(lesson)).toEqual(shape(mod.default as Lesson));
		});
	}

	const lessonTs = (body: string) =>
		`import { defineLesson } from '#lesson';\n${body}\nexport default defineLesson({ title: 'T', sections: [{ title: 'S', text }] });`;

	it('resolves relative imports, subfolders and ?raw', () => {
		const files = new Map([
			['lesson.ts', lessonTs(`import { text } from './parts/text';`)],
			['parts/text.ts', `import t from '../intro.md?raw';\nexport const text: string = t;`],
			['intro.md', 'Hello']
		]);
		expect(runLesson('x', files).sections[0].text).toBe('Hello');
	});

	it('names the file and the fix in errors', () => {
		const run = (files: [string, string][]) => () => runLesson('x', new Map(files));
		expect(run([['lesson.ts', lessonTs(`import text from './missing.md?raw';`)]])).toThrow(/^lesson\.ts: .*no file missing\.md/);
		expect(run([['lesson.ts', lessonTs(`import text from './a.md';`)]])).toThrow(/with '\.\/a\.md\?raw'/);
		expect(run([['lesson.ts', lessonTs(`import text from '../other/a.md?raw';`)]])).toThrow(/outside the lesson folder/);
		expect(run([['lesson.ts', lessonTs(`import text from 'fs';`)]])).toThrow(/only '#engine', '#library', '#lesson'/);
		expect(run([['lesson.ts', lessonTs(`import { text } from './b';`)], ['b.ts', 'export const text = (;']])).toThrow(/^b\.ts: syntax error/);
		expect(run([['lesson.ts', lessonTs(`import { text } from './b';`)], ['b.ts', 'throw new Error("boom");']])).toThrow(/^b\.ts: boom$/);
		expect(run([['lesson.ts', 'export default 1;']])).toThrow(/defineLesson/);
		expect(run([])).toThrow(/no lesson\.ts/);
	});
});
