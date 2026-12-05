<script lang="ts">
	import '../app.css';
	import { afterNavigate } from '$app/navigation';
	import favicon from '#lib/assets/favicon.svg';
	import { LocalLessons, setLocalLessons } from '#lib/lesson/local/folder.svelte.ts';
	import { QuizResults, setQuizResults } from '#lib/lesson/quiz/results.svelte.ts';
	import { onMount } from 'svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// One results store per browser session (per request on the server).
	setQuizResults(new QuizResults());

	// The lessons folder the learner opened, shared by every page. Re-read on
	// navigation and when the tab regains focus (e.g. back from the editor).
	const local = new LocalLessons();
	setLocalLessons(local);
	onMount(() => void local.restore());
	afterNavigate(({ type }) => {
		if (type !== 'enter') local.refresh();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<svelte:window onfocus={() => local.refresh()} />

{@render children()}
