/**
 * Lessons used to be played at `/?lesson=<id>&section=<n>`; keep those links working.
 */
import { redirect } from '@sveltejs/kit';
import { lessonHref } from '#lib/lesson/href.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ url }) => {
	const id = url.searchParams.get('lesson');
	if (id) redirect(308, lessonHref(id, Number(url.searchParams.get('section')) || undefined));
};
