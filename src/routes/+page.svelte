<!--
	/ — the scene player. The URL (`?scene=<id>`) is the state: the header
	picks a scene, the pager and ←/→ keys move between scenes.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import ScenePage from '#lib/scenes/ScenePage.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const href = (id: string) => `?scene=${encodeURIComponent(id)}`;

	const scene = $derived(data.current?.scene ?? null);
	const index = $derived(data.scenes.findIndex((s) => s.id === data.id));
	const link = (i: number) => {
		const s = data.scenes[i];
		return s && { title: s.title, href: href(s.id) };
	};

	function isTyping(target: EventTarget | null) {
		return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName));
	}

	function onkeydown(e: KeyboardEvent) {
		if (index < 0 || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
		const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		const target = data.scenes[index + step];
		if (step === 0 || !target) return;
		e.preventDefault();
		goto(href(target.id));
	}
</script>

<svelte:head>
	<title>{scene ? scene.title : 'video engine'}</title>
</svelte:head>

<svelte:window {onkeydown} />

<div class="app">
	<header>
		{#if data.scenes.length > 0}
			<select value={data.id} onchange={(e) => goto(href(e.currentTarget.value))} aria-label="Scene">
				{#each data.scenes as s (s.id)}
					<option value={s.id}>{s.title}</option>
				{/each}
			</select>
		{/if}
	</header>

	<main>
		{#if scene && data.id}
			{#key data.id}
				<ScenePage {scene} number={index + 1} count={data.scenes.length} prev={link(index - 1)} next={link(index + 1)} />
			{/key}
		{:else if data.current}
			<div class="message error" role="alert">
				<strong>This scene failed to load.</strong>
				<pre>{data.current.error instanceof Error ? data.current.error.message : String(data.current.error)}</pre>
			</div>
		{:else if data.id}
			<p class="message">There is no scene called “{data.id}”.</p>
		{:else}
			<p class="message">No scenes yet. Add one in <code>src/scenes/</code>.</p>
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

	select {
		background: #202020;
		color: #e6e4df;
		border: 1px solid #333;
		border-radius: 6px;
		padding: 5px 10px;
		font: inherit;
		font-size: 14px;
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
