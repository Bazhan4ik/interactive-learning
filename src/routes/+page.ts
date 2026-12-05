/**
 * Resolves `?lesson=<id>&section=<n>` to a lesson and a section number.
 * Universal load: lessons contain functions (scenes), so this runs on the
 * server for SSR and again in the browser instead of being serialised.
 *
 * Lessons from a local folder (`local/<name>`) exist only in the browser, so
 * the page finds those itself and clamps the section to the lesson's length.
 */
import { lessonIds, loadLesson } from '#lib/lesson/registry.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ url }) => {
	const all = await Promise.all(lessonIds.map(loadLesson));
	const id = url.searchParams.get('lesson') ?? lessonIds[0] ?? null;
	const current = all.find((l) => l.id === id) ?? null;

	const requested = Number.parseInt(url.searchParams.get('section') ?? '1', 10);
	const section = Number.isNaN(requested) ? 1 : Math.max(1, requested);

	return {
		lessons: all.map((l) => ({ id: l.id, title: l.lesson?.title ?? `${l.id} (failed to load)` })),
		id,
		current,
		section
	};
};
