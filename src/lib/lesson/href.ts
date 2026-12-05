/**
 * URLs of the lesson pages: `/learn` lists lessons, `/learn/<id>?section=<n>`
 * plays one (an example's id is `examples/<name>`).
 */
export const lessonHref = (id: string, section?: number) =>
	`/learn/${id.split('/').map(encodeURIComponent).join('/')}${section ? `?section=${section}` : ''}`;
