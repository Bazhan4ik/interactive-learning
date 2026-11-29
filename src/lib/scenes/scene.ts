/**
 * Scenes: what the app plays. A scene is a title, a text (markdown + LaTeX)
 * shown on the left, and a video shown on the right. The video is an engine
 * scene (a `*.scene.ts` file) driven by a timeline.
 *
 * A scene is a folder in `src/scenes/` (generated) or `src/examples/scenes/`
 * whose `scene.ts` default-exports `defineVideoScene({...})`. See `src/scenes/README.md`.
 */
import type { AnyScene } from '#engine';

export interface VideoSceneDefinition {
	/** Scene title, e.g. `'Good morning'`. */
	title: string;
	/** Text shown next to the video, in markdown: usually `import text from './text.md?raw'`. */
	text: string;
	/** The video: the default export of a `*.scene.ts` file, usually `./video.scene.ts`. */
	video: AnyScene;
}

export interface VideoScene {
	readonly title: string;
	readonly text: string;
	readonly video: AnyScene;
}

const isEngineScene = (x: unknown): x is AnyScene =>
	typeof x === 'object' && x !== null && 'definition' in x && 'viewport' in x;

/** Validate a scene. Use as `export default defineVideoScene({...})`. */
export function defineVideoScene(def: VideoSceneDefinition): VideoScene {
	if (typeof def?.title !== 'string' || !def.title.trim()) {
		throw new Error('defineVideoScene: `title` must be a non-empty string');
	}
	const where = `scene "${def.title}"`;
	if (typeof def.text !== 'string' || !def.text.trim()) {
		throw new Error(`${where}: \`text\` must be non-empty markdown (did the .md?raw import work?)`);
	}
	if (!isEngineScene(def.video)) {
		throw new Error(`${where}: \`video\` must be the default export of a *.scene.ts file (\`import video from './video.scene'\`)`);
	}
	if (def.video.duration <= 0) {
		throw new Error(`${where}: \`video\` has no duration; give its defineScene a \`timeline\` (or a \`duration\`)`);
	}
	return { title: def.title, text: def.text, video: def.video };
}

export const isVideoScene = (x: unknown): x is VideoScene =>
	typeof x === 'object' &&
	x !== null &&
	typeof (x as VideoScene).title === 'string' &&
	typeof (x as VideoScene).text === 'string' &&
	isEngineScene((x as VideoScene).video);
