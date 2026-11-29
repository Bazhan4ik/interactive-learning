/**
 * Discovers scenes:
 *  - generated scenes, `src/scenes/<id>/scene.ts` (git-ignored, local only)
 *  - example scenes, `src/examples/scenes/<name>/scene.ts` (in the
 *    repository), with id `examples/<name>` so they never clash with a
 *    generated scene of the same name.
 *
 * Scenes load lazily and independently, so a broken (e.g. badly generated)
 * scene only breaks itself and reports why.
 */
import { isVideoScene, type VideoScene } from './scene';

type Manifest = { default?: unknown };

const generated = import.meta.glob<Manifest>('/src/scenes/*/scene.ts');
const examples = import.meta.glob<Manifest>('/src/examples/scenes/*/scene.ts');

/** `.../<folder>/scene.ts` → `<folder>` */
const folderOf = (file: string) => file.split('/').at(-2) ?? file;

const sources = new Map<string, { file: string; load: () => Promise<Manifest> }>([
	...Object.entries(generated).map(([file, load]) => [folderOf(file), { file, load }] as const),
	...Object.entries(examples).map(([file, load]) => [`examples/${folderOf(file)}`, { file, load }] as const)
]);

/** Generated scenes first, then examples; each alphabetical. */
export const sceneIds: readonly string[] = [
	...Object.keys(generated).map(folderOf).sort(),
	...Object.keys(examples).map((file) => `examples/${folderOf(file)}`).sort()
];

export type LoadedScene =
	| { id: string; scene: VideoScene; error: null }
	| { id: string; scene: null; error: unknown };

export async function loadScene(id: string): Promise<LoadedScene> {
	const source = sources.get(id);
	if (!source) {
		const error = new Error(
			`No scene "${id}": generated scenes are src/scenes/<id>/scene.ts, ` +
				`example scenes are src/examples/scenes/<name>/scene.ts with id "examples/<name>"`
		);
		return { id, scene: null, error };
	}
	try {
		const mod = await source.load();
		if (!isVideoScene(mod.default)) throw new Error(`${source.file} must \`export default defineVideoScene({...})\``);
		return { id, scene: mod.default, error: null };
	} catch (error) {
		return { id, scene: null, error };
	}
}
