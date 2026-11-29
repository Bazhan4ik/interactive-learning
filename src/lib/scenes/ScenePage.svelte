<!--
	One scene: its text on the left, its video on the right.

	The page scrolls as a whole: the text column flows, the video column is
	sticky so the video stays on screen while the text moves.

	Navigation between scenes is plain links, so the URL is the source of
	truth. Mount one ScenePage per scene ({#key}) so the player starts fresh.
-->
<script lang="ts">
	import { SceneView } from '#engine/svelte';
	import { renderMarkdown } from './markdown';
	import './prose.css';
	import type { VideoScene } from './scene';

	interface Link {
		title: string;
		href: string;
	}

	interface Props {
		scene: VideoScene;
		/** 1-based position in the scene list. */
		number: number;
		count: number;
		prev?: Link;
		next?: Link;
	}

	let { scene, number, count, prev, next }: Props = $props();
</script>

<div class="scene-page">
	<article class="text">
		<header>
			<p class="count">Scene {number} of {count}</p>
			<h1>{scene.title}</h1>
		</header>

		<div class="prose body">
			<!-- renderMarkdown escapes raw HTML and unsafe links (see markdown.ts) -->
			{@html renderMarkdown(scene.text)}
		</div>

		<nav class="pager" aria-label="Scene navigation">
			{#if prev}
				<a class="prev" href={prev.href}>
					<span class="dir">← Previous</span>
					<span class="name">{prev.title}</span>
				</a>
			{:else}
				<span></span>
			{/if}
			{#if next}
				<a class="next" href={next.href}>
					<span class="dir">Next →</span>
					<span class="name">{next.title}</span>
				</a>
			{:else}
				<span class="next end">
					<span class="dir">Last scene</span>
				</span>
			{/if}
		</nav>
	</article>

	<section class="stage" aria-label="Video">
		<!-- --aspect lets CSS fit the video to the column's width *and* height -->
		<div class="video" style:--aspect={scene.video.size[0] / scene.video.size[1]}>
			<SceneView scene={scene.video} label={scene.title} />
		</div>
	</section>
</div>

<style>
	.scene-page {
		display: grid;
		grid-template-columns: minmax(360px, 38%) minmax(0, 1fr);
		align-items: start;
	}

	/* ---- text column (flows with the page) ---- */

	.text {
		min-width: 0;
		padding: 40px 44px 48px;
	}

	.text > :global(*) {
		max-width: 40rem;
	}

	header {
		margin-bottom: 26px;
	}

	.count {
		margin: 0 0 6px;
		font-size: 13px;
		color: #8b909a;
		font-variant-numeric: tabular-nums;
	}

	h1 {
		margin: 0;
		font-size: 27px;
		line-height: 1.25;
		font-weight: 600;
		letter-spacing: -0.01em;
		color: #f2f0eb;
	}

	/* ---- pager (end of the text) ---- */

	.pager {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		margin-top: 48px;
	}

	.pager a,
	.pager .end {
		display: flex;
		flex-direction: column;
		gap: 2px;
		max-width: 48%;
		padding: 8px 12px;
		margin: -8px -12px;
		border-radius: 6px;
		text-decoration: none;
		transition: background 120ms ease;
	}

	.pager a:hover {
		background: #222;
	}

	.pager .next {
		text-align: right;
		align-items: flex-end;
	}

	.dir {
		font-size: 14px;
		font-weight: 500;
		color: #e6e4df;
	}

	.end .dir {
		color: #5c5c5c;
		font-weight: 400;
	}

	.name {
		font-size: 13px;
		color: #8b909a;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
	}

	/* ---- video column (sticky: always on screen) ---- */

	.stage {
		position: sticky;
		top: var(--header-height);
		height: calc(100dvh - var(--header-height));
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 32px 40px;
		container-type: size;
	}

	/* As wide as possible while the video plus its controls (~56px) fit the height. */
	.video {
		width: min(100%, 1100px, calc((100cqh - 56px) * var(--aspect)));
	}

	@media (max-width: 900px) {
		.scene-page {
			grid-template-columns: 1fr;
		}

		/* Video on top, pinned under the header while the text scrolls beneath it. */
		.stage {
			order: -1;
			z-index: 5;
			height: auto;
			padding: 12px 16px;
			container-type: normal;
			background: #191919;
		}

		.video {
			width: min(100%, calc(45dvh * var(--aspect)));
		}

		.text {
			padding: 24px 20px 32px;
		}
	}
</style>
