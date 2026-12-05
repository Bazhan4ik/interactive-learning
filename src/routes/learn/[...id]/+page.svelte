<!--
	/learn/<id> — the lesson player. The URL (`?section=<n>`) is the state: the
	lesson view and ←/→ keys move between sections. A lesson from the opened
	folder takes precedence over a bundled one with the same id (on a dev
	server, `src/lessons/` is both).
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { clamp } from '#engine';
	import LessonView from '#lib/lesson/LessonView.svelte';
	import { lessonHref } from '#lib/lesson/href.ts';
	import { getLocalLessons } from '#lib/lesson/local/folder.svelte.ts';
	import type { LoadedLesson } from '#lib/lesson/registry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const local = getLocalLessons();

	const current: LoadedLesson | null = $derived(local.lessons.find((l) => l.id === data.id) ?? data.bundled);
	const lesson = $derived(current?.lesson ?? null);
	const section = $derived(clamp(data.section, 1, lesson?.sections.length ?? 1));
	const title = $derived(lesson ? `${lesson.sections[section - 1].title} · ${lesson.title}` : 'Interactive Learning');

	function isTyping(target: EventTarget | null) {
		return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName));
	}

	function onkeydown(e: KeyboardEvent) {
		// Handles consume arrow keys themselves (and call preventDefault).
		if (!lesson || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
		const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		const target = section + step;
		if (step === 0 || target < 1 || target > lesson.sections.length) return;
		e.preventDefault();
		goto(lessonHref(data.id, target));
	}
</script>

<svelte:head>
	<title>{title}</title>
</svelte:head>

<svelte:window {onkeydown} />

<div class="app">
	<header>
		<a class="back" href="/learn">← Lessons</a>
		{#if lesson}
			<span class="lesson-title">{lesson.title}</span>
		{/if}
	</header>

	<main>
		{#if lesson}
			{@const id = data.id}
			{#key `${id}:${section}`}
				<!-- a lesson re-read from the folder after a change is a new object -->
				{#key lesson}
					<LessonView lessonId={id} {lesson} {section} hrefFor={(n) => lessonHref(id, n)} />
				{/key}
			{/key}
		{:else if current}
			<div class="message error" role="alert">
				<strong>This lesson failed to load.</strong>
				<pre>{current.error instanceof Error ? current.error.message : String(current.error)}</pre>
			</div>
		{:else if !local.restored}
			<!-- reading the folder -->
		{:else if local.status === 'unsupported'}
			<p class="message">Lessons from a folder on your computer need Chrome or Edge.</p>
		{:else if local.status === 'prompt'}
			<div class="message">
				<p>“{data.id}” is a lesson in “{local.name}”, which Chrome needs your permission to read again.</p>
				<button class="button primary" onclick={() => local.reconnect()}>Allow reading “{local.name}”</button>
			</div>
		{:else if local.status === 'none'}
			<div class="message">
				<p>“{data.id}” is a lesson from a folder on your computer.</p>
				<button class="button primary" onclick={() => local.open()}>Open folder</button>
			</div>
		{:else}
			<p class="message">There is no lesson “{data.id}” in “{local.name}”. <a href="/learn">See its lessons</a>.</p>
		{/if}
	</main>
</div>

<style>
	.app {
		min-height: 100dvh;
	}

	/* The page scrolls as a whole; the header stays on top. */
	header {
		position: sticky;
		top: 0;
		z-index: 10;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20px;
		height: var(--header-height);
		padding: 0 24px;
		border-bottom: 1px solid #262626;
		background: #191919;
		font-size: 14px;
	}

	.back {
		color: #e6e4df;
		text-decoration: none;
	}

	.back:hover {
		color: #fff;
	}

	.lesson-title {
		overflow: hidden;
		color: #8b909a;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.message {
		max-width: 40rem;
		margin: 48px auto;
		padding: 0 24px;
		color: #8b909a;
	}

	.message a {
		color: #e6e4df;
	}

	.error {
		display: flex;
		flex-direction: column;
		gap: 8px;
		color: #f0a3a7;
	}

	.error pre {
		margin: 0;
		padding: 12px;
		border: 1px solid #5a2a2e;
		background: #221819;
		white-space: pre-wrap;
		font-size: 13px;
	}
</style>
