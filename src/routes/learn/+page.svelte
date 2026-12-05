<!--
	/learn — the lessons in the opened folder, then the examples. On a dev
	server with no folder open, the lessons in `src/lessons/` instead.
-->
<script lang="ts">
	import { lessonHref } from '#lib/lesson/href.ts';
	import { getLocalLessons } from '#lib/lesson/local/folder.svelte.ts';
	import type { LoadedLesson } from '#lib/lesson/registry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const local = getLocalLessons();

	const isExample = (l: LoadedLesson) => l.id.startsWith('examples/');
	// The opened folder's lessons; without one, those bundled from src/lessons/ (dev server only).
	const mine = $derived(local.status === 'ready' ? local.lessons : data.bundled.filter((l) => !isExample(l)));
	const examples = $derived(data.bundled.filter(isExample));

	const sections = (n: number) => (n === 1 ? '1 section' : `${n} sections`);
</script>

<svelte:head>
	<title>Lessons · Interactive Learning</title>
</svelte:head>

{#snippet list(lessons: LoadedLesson[])}
	<ul>
		{#each lessons as l (l.id)}
			<li>
				<a href={lessonHref(l.id)}>
					<span class="title">{l.lesson?.title ?? l.id}</span>
					{#if l.lesson}
						<span class="meta">{sections(l.lesson.sections.length)}</span>
					{:else}
						<span class="meta failed">Failed to load</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

<header>
	<a class="home" href="/">Interactive Learning</a>
	{#if local.status === 'ready' || local.status === 'prompt'}
		<div class="folder">
			<span class="label">Folder</span>
			<strong>{local.name}</strong>
			<button class="button" onclick={() => local.open()}>Change</button>
			<button class="button" onclick={() => local.close()} aria-label="Close folder" title="Close folder">×</button>
		</div>
	{/if}
</header>

<main>
	<h1>Lessons</h1>

	{#if local.error}
		<p class="note error" role="alert">{local.error}</p>
	{/if}

	{#if local.restored && local.status === 'prompt'}
		<div class="callout">
			<p>Chrome needs your permission to read “{local.name}” again.</p>
			<button class="button primary" onclick={() => local.reconnect()}>Allow reading “{local.name}”</button>
		</div>
	{:else if local.restored && local.status === 'none'}
		<div class="callout">
			<p>Open the folder with your lessons: one lesson folder, or a folder of them like <code>src/lessons</code>.</p>
			<button class="button primary" onclick={() => local.open()}>Open folder</button>
		</div>
	{:else if local.restored && local.status === 'unsupported' && mine.length === 0}
		<p class="note">Opening a lessons folder needs Chrome or Edge.</p>
	{/if}

	<!-- Only once the folder is read, so rows don't move under the pointer when its lessons arrive. -->
	{#if local.restored}
		{#if mine.length > 0}
			{@render list(mine)}
		{/if}

		{#if examples.length > 0}
			<h2>Examples</h2>
			{@render list(examples)}
		{/if}
	{/if}
</main>

<style>
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20px;
		height: var(--header-height);
		padding: 0 24px;
		border-bottom: 1px solid #262626;
		font-size: 14px;
	}

	.home {
		color: #e6e4df;
		font-weight: 600;
		text-decoration: none;
	}

	.folder {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.folder strong {
		overflow: hidden;
		font-weight: 600;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.label {
		color: #8b909a;
	}

	main {
		max-width: 44rem;
		margin: 0 auto;
		padding: 40px 24px 64px;
	}

	h1 {
		margin: 0 0 24px;
		font-size: 28px;
		font-weight: 650;
		letter-spacing: -0.01em;
	}

	h2 {
		margin: 40px 0 12px;
		color: #8b909a;
		font-size: 13px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid #262626;
	}

	li a {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
		padding: 14px 4px;
		border-bottom: 1px solid #262626;
		color: #e6e4df;
		text-decoration: none;
	}

	li a:hover .title {
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.title {
		font-size: 16px;
	}

	.meta {
		flex-shrink: 0;
		color: #8b909a;
		font-size: 13px;
	}

	.failed {
		color: #f0a3a7;
	}

	.callout {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 14px;
		margin-bottom: 32px;
		padding: 20px;
		border: 1px solid #262626;
		border-radius: 8px;
		background: #1e1e1e;
	}

	.callout p {
		margin: 0;
		color: #b9bcc2;
	}

	code {
		font-size: 0.92em;
	}

	.note {
		margin: 0 0 24px;
		color: #8b909a;
		font-size: 14px;
	}

	.error {
		color: #f0a3a7;
	}
</style>
