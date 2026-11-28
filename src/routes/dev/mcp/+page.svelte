<!--
	/dev/mcp — try the MCP App locally: edit scene code, call `show_scene` on
	this app's /mcp, and see the view in a sandboxed iframe under the spec's
	default CSP, next to the text Claude would get back.
-->
<script lang="ts">
	import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';
	import type { Attachment } from 'svelte/attachments';
	import { showScene, type ShowSceneRun } from '#lib/dev/mcp-host.ts';
	import example from '../../../examples/vector-addition.scene.ts?raw';

	let code = $state(example);
	let run = $state.raw<ShowSceneRun | null>(null);
	let error = $state('');
	let busy = $state(false);
	let height = $state(240);

	async function show() {
		busy = true;
		error = '';
		try {
			run = await showScene(code);
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	// One bridge per run: the view handshakes, then gets the call's input and result.
	const bridgeTo =
		({ args, result }: ShowSceneRun): Attachment<HTMLIFrameElement> =>
		(iframe) => {
			const target = iframe.contentWindow!;
			const bridge = new AppBridge(null, { name: 'learn-dev-host', version: '0' }, {}, { hostContext: { theme: 'dark' } });
			bridge.onsizechange = ({ height: h }) => {
				if (h) height = h;
			};
			bridge.oninitialized = () => {
				bridge.sendToolInput({ arguments: args });
				bridge.sendToolResult(result);
			};
			bridge.connect(new PostMessageTransport(target, target));
			return () => bridge.close();
		};

	const resultText = (r: ShowSceneRun) => r.result.content.map((c) => (c.type === 'text' ? c.text : `[${c.type}]`)).join('\n');
</script>

<svelte:head>
	<title>engine · mcp</title>
</svelte:head>

<div class="dev">
	<header>
		<span class="brand">engine / mcp</span>
		<button type="button" onclick={show} disabled={busy}>{busy ? 'checking…' : 'show_scene'}</button>
		<a href="/dev">scenes</a>
	</header>

	<main>
		<textarea bind:value={code} spellcheck="false" aria-label="Scene code"></textarea>

		<section class="stage">
			{#if error}
				<pre class="error">{error}</pre>
			{/if}
			{#if run}
				{#key run}
					<iframe {@attach bridgeTo(run)} title="Scene view" sandbox="allow-scripts" srcdoc={run.html} style:height="{height}px"></iframe>
				{/key}
				<h2>{run.result.isError ? 'Error returned to Claude' : 'Returned to Claude'}</h2>
				<pre>{resultText(run)}</pre>
			{:else if !error}
				<p class="status">Edit the scene and press show_scene. The view runs under the CSP chat hosts use: no eval, no WebAssembly.</p>
			{/if}
		</section>
	</main>
</div>

<style>
	.dev {
		display: flex;
		flex-direction: column;
		height: 100dvh;
		background: #0b0c0f;
		color: #c9c7c2;
		font-size: 13px;
		line-height: 1.5;
	}

	header {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 10px 16px;
		border-bottom: 1px solid #1d2026;
	}

	.brand {
		color: #8b909a;
		font-family: ui-monospace, Menlo, monospace;
	}

	header a {
		margin-left: auto;
		color: #8b909a;
	}

	button {
		background: #14161b;
		color: #e6e4df;
		border: 1px solid #2b2f37;
		border-radius: 4px;
		padding: 4px 10px;
		font: 12px ui-monospace, Menlo, monospace;
		cursor: pointer;
	}

	button:hover:not(:disabled) {
		border-color: #4a4f59;
	}

	main {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
	}

	textarea {
		resize: none;
		border: 0;
		border-right: 1px solid #1d2026;
		padding: 12px 16px;
		background: #0b0c0f;
		color: #c9c7c2;
		font: 12.5px/1.6 ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
		tab-size: 2;
		outline: none;
	}

	.stage {
		overflow: auto;
		padding: 20px 24px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	iframe {
		width: 100%;
		border: 0;
		flex-shrink: 0;
	}

	h2 {
		margin: 8px 0 0;
		font-size: 12px;
		font-weight: 500;
		color: #8b909a;
	}

	pre {
		margin: 0;
		white-space: pre-wrap;
		font: 12px/1.55 ui-monospace, Menlo, monospace;
	}

	.error {
		color: #f0a3a7;
	}

	.status {
		color: #8b909a;
	}

	@media (max-width: 800px) {
		main {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
		}

		textarea {
			border-right: 0;
			border-bottom: 1px solid #1d2026;
		}
	}
</style>
