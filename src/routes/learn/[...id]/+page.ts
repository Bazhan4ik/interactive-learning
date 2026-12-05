/**
 * Resolves `/learn/<id>?section=<n>` to a lesson and a section number.
 * Universal load: lessons contain functions (scenes), so this runs on the
 * server for SSR and again in the browser instead of being serialised.
 *
 * This finds the lessons bundled with the app (examples, and generated
 * lessons on a dev server). Lessons from the opened folder exist only in the
 * browser, so the page finds those itself and clamps the section to the
 * lesson's length.
 */
import { lessonIds, loadLesson } from '#lib/lesson/registry.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, url }) => {
	const id = params.id;
	const requested = Number.parseInt(url.searchParams.get('section') ?? '1', 10);
	return {
		id,
		bundled: lessonIds.includes(id) ? await loadLesson(id) : null,
		section: Number.isNaN(requested) ? 1 : Math.max(1, requested)
	};
};
