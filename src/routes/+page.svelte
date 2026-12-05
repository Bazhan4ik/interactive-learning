<!--
	/ — home: open a lessons folder, then pick a lesson at /learn.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { getLocalLessons } from '#lib/lesson/local/folder.svelte.ts';

	const local = getLocalLessons();

	async function open() {
		if (await local.open()) goto('/learn');
	}

	async function resume() {
		if (local.status === 'prompt') await local.reconnect();
		if (local.status === 'ready') goto('/learn');
	}
</script>

<svelte:head>
	<title>Interactive Learning</title>
</svelte:head>

<main>
	<h1>Interactive Learning</h1>

	{#if local.restored && local.status === 'unsupported'}
		<p class="note">Opening a lessons folder needs Chrome or Edge. <a href="/learn">See the examples</a>.</p>
	{:else}
		<button class="button primary" onclick={open}>Open folder</button>
		{#if local.restored && local.name}
			<button class="resume" onclick={resume}>or continue with “{local.name}”</button>
		{/if}
		{#if local.error}
			<p class="note error" role="alert">{local.error}</p>
		{/if}
	{/if}
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
		min-height: 100dvh;
		padding: 24px;
		text-align: center;
	}

	h1 {
		margin: 0 0 12px;
		font-size: clamp(2rem, 6vw, 3.25rem);
		font-weight: 650;
		letter-spacing: -0.02em;
	}

	.resume {
		padding: 0;
		border: 0;
		background: none;
		color: #8b909a;
		font: inherit;
		font-size: 14px;
		cursor: pointer;
	}

	.resume:hover {
		color: #e6e4df;
		text-decoration: underline;
	}

	.note {
		max-width: 32rem;
		margin: 0;
		color: #8b909a;
		font-size: 14px;
	}

	.note a {
		color: #e6e4df;
	}

	.error {
		color: #f0a3a7;
	}
</style>
