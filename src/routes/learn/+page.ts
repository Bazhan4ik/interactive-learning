/**
 * The lessons bundled with the app, for the list: examples, and generated
 * lessons on a dev server. Universal load, like the player's: lessons
 * contain functions. Lessons from the opened folder are added by the page.
 */
import { lessonIds, loadLesson } from '#lib/lesson/registry.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async () => ({ bundled: await Promise.all(lessonIds.map(loadLesson)) });
