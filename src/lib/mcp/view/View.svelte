<!--
	The scene view inside the chat. Connects to the host, waits for the
	`show_scene` result (the server has compiled and checked the code by then)
	and plays the scene with the same SceneView the lesson player uses.
-->
<script lang="ts">
	import { App } from '@modelcontextprotocol/ext-apps';
	import type { AnyScene } from '#engine';
	import { SceneView } from '#engine/svelte';
	import { runScene } from './run';

	type Status =
		| { kind: 'waiting' }
		| { kind: 'checking' }
		| { kind: 'failed'; message: string }
		| { kind: 'ready'; scene: AnyScene };

	let status = $state.raw<Status>({ kind: 'waiting' });

	const app = new App({ name: 'learn-scene-view', version: '0.1.0' });

	app.ontoolinput = () => {
		if (status.kind === 'waiting') status = { kind: 'checking' };
	};

	app.ontoolresult = (result) => {
		const text = result.content?.flatMap((c) => (c.type === 'text' ? [c.text] : [])).join('\n') ?? '';
		const js = (result.structuredContent as { js?: unknown } | undefined)?.js;
		if (result.isError || typeof js !== 'string') {
			status = { kind: 'failed', message: text || 'The scene could not be shown.' };
			return;
		}
		try {
			status = { kind: 'ready', scene: runScene(js) };
		} catch (e) {
			status = { kind: 'failed', message: e instanceof Error ? e.message : String(e) };
		}
	};

	app.ontoolcancelled = () => {
		if (status.kind !== 'ready') status = { kind: 'failed', message: 'Cancelled.' };
	};

	app.connect().catch((e) => {
		status = { kind: 'failed', message: `Could not connect to the chat: ${e instanceof Error ? e.message : e}` };
	});
</script>

<main class="card">
	{#if status.kind === 'ready'}
		<SceneView scene={status.scene} />
	{:else if status.kind === 'failed'}
		<div class="note failed" role="alert">
			<strong>The scene didn't render</strong>
			<pre>{status.message}</pre>
		</div>
	{:else}
		<div class="note" aria-live="polite">{status.kind === 'checking' ? 'Checking the scene…' : 'Waiting for the scene…'}</div>
	{/if}
</main>

<style>
	:global(html),
	:global(body) {
		margin: 0;
		background: transparent;
		color: #e6e4df;
		font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
		-webkit-font-smoothing: antialiased;
	}

	:global(*),
	:global(*::before),
	:global(*::after) {
		box-sizing: border-box;
	}

	.card {
		background: #191919;
		border-radius: 12px;
		padding: 12px;
	}

	.note {
		display: grid;
		place-content: center;
		min-height: 120px;
		color: #8b909a;
		font-size: 14px;
	}

	.failed {
		place-content: start;
		gap: 8px;
		min-height: 0;
		padding: 4px;
		color: #f0a3a7;
	}

	.failed pre {
		margin: 0;
		white-space: pre-wrap;
		font: 13px/1.45 ui-monospace, Menlo, monospace;
	}
</style>
