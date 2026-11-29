import { describe, expect, it } from 'vitest';
import { defineScene } from '#engine';
import { sceneIds, loadScene } from './registry';
import { defineVideoScene } from './scene';

describe('defineVideoScene', () => {
	const video = defineScene({ timeline: { a: 1 }, draw: () => null });

	it('keeps title, text and video', () => {
		expect(defineVideoScene({ title: 'T', text: 'x', video })).toEqual({ title: 'T', text: 'x', video });
	});

	it('explains what is wrong and where', () => {
		expect(() => defineVideoScene({ title: '', text: 'x', video })).toThrow(/`title` must be a non-empty string/);
		expect(() => defineVideoScene({ title: 'T', text: ' ', video })).toThrow(/scene "T": `text` must be non-empty markdown/);
		expect(() => defineVideoScene({ title: 'T', text: 'x', video: {} as never })).toThrow(/`video` must be the default export/);
		expect(() => defineVideoScene({ title: 'T', text: 'x', video: defineScene({ draw: () => null }) })).toThrow(/has no duration/);
	});
});

describe('scene registry', () => {
	it('finds example scenes under examples/', () => {
		expect(sceneIds).toContain('examples/good-morning');
	});

	it('lists generated scenes before examples', () => {
		const firstExample = sceneIds.findIndex((id) => id.startsWith('examples/'));
		expect(sceneIds.slice(firstExample).every((id) => id.startsWith('examples/'))).toBe(true);
	});

	it('loads a scene', async () => {
		const loaded = await loadScene('examples/good-morning');
		expect(loaded.error).toBeNull();
		expect(loaded.scene?.video.duration).toBeGreaterThan(0);
	});

	it('reports unknown ids instead of throwing', async () => {
		expect((await loadScene('nope')).error).toBeInstanceOf(Error);
		// an example's folder name alone is not its id
		expect((await loadScene('good-morning')).error).toBeInstanceOf(Error);
	});
});
