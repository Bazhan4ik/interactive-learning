<!--
	/ — the lesson player. The URL (`?lesson=<id>&section=<n>`) is the state:
	the header picks a lesson, the lesson view and ←/→ keys move between sections.
	In Chrome the header can also open a folder of lessons on this machine
	(ids `local/<name>`), read in the browser and re-read when the tab regains focus.
-->
<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { clamp } from '#engine';
	import LessonView from '#lib/lesson/LessonView.svelte';
	import { LOCAL_PREFIX, LocalLessons } from '#lib/lesson/local/folder.svelte.ts';
	import type { LoadedLesson } from '#lib/lesson/registry.ts';
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const href = (lesson: string, section = 1) => `?lesson=${encodeURIComponent(lesson)}&section=${section}`;

	const local = new LocalLessons();
	let restored = $state(false);

	onMount(async () => {
		await local.restore();
		restored = true;
		// Without generated lessons (the deployed app), start at the folder's first lesson.
		const first = local.lessons[0];
		const generated = data.lessons.some((l) => !l.id.startsWith('examples/'));
		if (first && !generated && !page.url.searchParams.has('lesson')) goto(href(first.id), { replaceState: true });
	});
	afterNavigate(({ type }) => {
		if (type !== 'enter') local.refresh();
	});

	const isLocal = $derived(data.id?.startsWith(LOCAL_PREFIX) ?? false);
	const current: LoadedLesson | null = $derived(isLocal ? (local.lessons.find((l) => l.id === data.id) ?? null) : data.current);
	const lesson = $derived(current?.lesson ?? null);
	const section = $derived(clamp(data.section, 1, lesson?.sections.length ?? 1));
	const title = $derived(lesson ? `${lesson.sections[section - 1].title} · ${lesson.title}` : 'learn');

	const localOptions = $derived(local.lessons.map((l) => ({ id: l.id, title: l.lesson?.title ?? `${l.id} (failed to load)` })));

	function isTyping(target: EventTarget | null) {
		return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName));
	}

	function onkeydown(e: KeyboardEvent) {
		// Handles consume arrow keys themselves (and call preventDefault).
		if (!lesson || !data.id || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
		const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		const target = section + step;
		if (step === 0 || target < 1 || target > lesson.sections.length) return;
		e.preventDefault();
		goto(href(data.id, target));
	}
</script>

<svelte:head>
	<title>{title}</title>
</svelte:head>

<svelte:window {onkeydown} onfocus={() => local.refresh()} />

{#snippet options(lessons: { id: string; title: string }[])}
	{#each lessons as l (l.id)}
		<option value={l.id}>{l.title}</option>
	{/each}
{/snippet}

<div class="app">
	<header>
		{#if local.status !== 'unsupported'}
			<div class="folder">
				{#if local.status === 'none'}
					<button onclick={() => local.open()}>Open lessons folder</button>
				{:else}
					<button
						onclick={() => (local.status === 'prompt' ? local.reconnect() : local.open())}
						title={local.status === 'prompt' ? 'Allow reading this folder again' : 'Open another folder'}
					>
						{local.status === 'prompt' ? 'Reconnect' : 'Folder:'} <strong>{local.name}</strong>
					</button>
					<button class="close" onclick={() => local.close()} aria-label="Close folder" title="Close folder">×</button>
				{/if}
			</div>
		{/if}
		{#if data.lessons.length + localOptions.length > 0}
			<select value={data.id} onchange={(e) => goto(href(e.currentTarget.value))} aria-label="Lesson">
				{#if localOptions.length > 0}
					<optgroup label={local.name}>{@render options(localOptions)}</optgroup>
					<optgroup label="This site">{@render options(data.lessons)}</optgroup>
				{:else}
					{@render options(data.lessons)}
				{/if}
			</select>
		{/if}
	</header>

	{#if local.error}
		<p class="folder-error" role="alert">{local.error}</p>
	{/if}

	<main>
		{#if lesson && data.id}
			{@const id = data.id}
			{#key `${id}:${section}`}
				<!-- a lesson re-read from the folder after a change is a new object -->
				{#key lesson}
					<LessonView lessonId={id} {lesson} {section} hrefFor={(n) => href(id, n)} />
				{/key}
			{/key}
		{:else if current}
			<div class="message error" role="alert">
				<strong>This lesson failed to load.</strong>
				<pre>{current.error instanceof Error ? current.error.message : String(current.error)}</pre>
			</div>
		{:else if isLocal && !restored}
			<!-- reading the folder -->
		{:else if isLocal && local.status === 'unsupported'}
			<p class="message">Lessons from a folder on your computer need Chrome or Edge.</p>
		{:else if isLocal && local.status !== 'ready'}
			<div class="message">
				<p>“{data.id}” is a lesson from a folder on your computer.</p>
				{#if local.status === 'prompt'}
					<button onclick={() => local.reconnect()}>Allow reading “{local.name}”</button>
				{:else}
					<button onclick={() => local.open()}>Open lessons folder</button>
				{/if}
			</div>
		{:else if data.id}
			<p class="message">There is no lesson called “{data.id}”.</p>
		{:else}
			<p class="message">No lessons yet. Add one in <code>src/lessons/</code>.</p>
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
		justify-content: flex-end;
		gap: 20px;
		height: var(--header-height);
		padding: 0 24px;
		border-bottom: 1px solid #262626;
		background: #191919;
	}

	.folder {
		display: flex;
		gap: 4px;
		margin-right: auto;
	}

	select,
	button {
		background: #202020;
		color: #e6e4df;
		border: 1px solid #333;
		border-radius: 6px;
		padding: 5px 10px;
		font: inherit;
		font-size: 14px;
	}

	button {
		cursor: pointer;
	}

	button:hover {
		border-color: #4a4a4a;
	}

	button strong {
		font-weight: 600;
	}

	.close {
		padding: 5px 9px;
		color: #8b909a;
	}

	.folder-error {
		margin: 0;
		padding: 8px 24px;
		border-bottom: 1px solid #5a2a2e;
		background: #221819;
		color: #f0a3a7;
		font-size: 14px;
	}

	.message button {
		margin-top: 4px;
	}

	.message {
		max-width: 40rem;
		margin: 48px auto;
		padding: 0 24px;
		color: #8b909a;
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
