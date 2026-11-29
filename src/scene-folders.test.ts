/**
 * Checks every scene folder: generated scenes in src/scenes/ and example
 * scenes in src/examples/scenes/. Videos themselves are smoke tested in
 * src/scenes.test.ts; this checks the folder structure around them.
 * A generated scene must pass these before it is shown.
 */
import { describe, expect, it } from 'vitest';
import { isVideoScene } from '#scenes';
import { findMathErrors, renderMarkdown } from '#lib/scenes/markdown.ts';

// import.meta.glob only accepts inline literals, so the patterns are repeated.
const manifests = import.meta.glob<{ default: unknown }>(['./scenes/*/scene.ts', './examples/scenes/*/scene.ts'], {
	eager: true
});
const texts = import.meta.glob<string>(['./scenes/*/*.md', './examples/scenes/*/*.md'], {
	eager: true,
	query: '?raw',
	import: 'default'
});
const videos = import.meta.glob<{ default: unknown }>(['./scenes/*/*.scene.ts', './examples/scenes/*/*.scene.ts'], {
	eager: true
});
/** `./scenes/<id>/scene.ts` → `scenes/<id>` */
const folderOf = (file: string) => file.slice(2, file.lastIndexOf('/'));

describe('scene folders', () => {
	it('found scenes', () => {
		expect(Object.keys(manifests).length).toBeGreaterThan(0);
	});

	for (const [file, mod] of Object.entries(manifests)) {
		const folder = folderOf(file);

		describe(folder, () => {
			it('scene.ts default-exports defineVideoScene(...)', () => {
				expect(isVideoScene(mod.default)).toBe(true);
			});
			if (!isVideoScene(mod.default)) return;
			const scene = mod.default;

			it('renders its text, with valid LaTeX', () => {
				expect(renderMarkdown(scene.text).length).toBeGreaterThan(0);
				expect(findMathErrors(scene.text)).toEqual([]);
			});

			it('uses every .md file in its folder (nothing forgotten)', () => {
				for (const [md, text] of Object.entries(texts)) {
					if (folderOf(md) === folder) expect(text, `${md} is not the scene's text`).toBe(scene.text);
				}
			});

			it('uses every .scene.ts file in its folder (nothing forgotten)', () => {
				for (const [videoFile, videoMod] of Object.entries(videos)) {
					if (folderOf(videoFile) === folder) expect(videoMod.default, `${videoFile} is not the scene's video`).toBe(scene.video);
				}
			});
		});
	}
});
