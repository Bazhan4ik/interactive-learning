/**
 * Resolves `?scene=<id>` to a scene.
 * Universal load: scenes contain functions (videos), so this runs on the
 * server for SSR and again in the browser instead of being serialised.
 */
import { loadScene, sceneIds } from '#lib/scenes/registry.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ url }) => {
	const all = await Promise.all(sceneIds.map(loadScene));
	const id = url.searchParams.get('scene') ?? sceneIds[0] ?? null;
	const current = all.find((s) => s.id === id) ?? null;

	return {
		scenes: all.map((s) => ({ id: s.id, title: s.scene?.title ?? `${s.id} (failed to load)` })),
		id,
		current
	};
};
