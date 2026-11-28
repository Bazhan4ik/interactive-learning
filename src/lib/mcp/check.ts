/**
 * Checks a scene from a chat the way `src/scenes.test.ts` checks scene files
 * (renders at sampled times, handles bind to state keys, state is JSON), and
 * summarises what it shows: Claude can't see the picture, so the summary
 * (labels, handles, checks) is how it knows the scene came out as intended.
 */
import { evaluateScene, renderSvg, type AnyScene, type Frame } from '#engine';

export interface SceneSummary {
	size: readonly [number, number];
	duration: number;
	loop: boolean;
	phases: string[];
	state: string[];
	handles: string[];
	checks: Record<string, boolean>;
	/** Distinct text labels visible at the end of the animation. */
	texts: string[];
	primitives: number;
}

export interface SceneReport {
	/** Empty when the scene is fine. Each one says what to fix. */
	problems: string[];
	summary: SceneSummary;
}

const sampleTimes = (duration: number) => (duration > 0 ? [0, 0.25, 0.5, 0.75, 1].map((f) => f * duration) : [0]);

/** First path under `value` that is not plain JSON data, or null. */
function nonJsonPath(value: unknown, path: string): string | null {
	if (value === null || typeof value === 'string' || typeof value === 'boolean') return null;
	if (typeof value === 'number') return Number.isFinite(value) ? null : path;
	if (Array.isArray(value)) {
		for (let i = 0; i < value.length; i++) {
			const bad = nonJsonPath(value[i], `${path}[${i}]`);
			if (bad) return bad;
		}
		return null;
	}
	if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
		for (const [k, v] of Object.entries(value)) {
			const bad = nonJsonPath(v, `${path}.${k}`);
			if (bad) return bad;
		}
		return null;
	}
	return path;
}

/**
 * `describeError` turns a thrown error into a problem message; the sandbox
 * passes one that adds the line of the scene code it came from.
 */
export function checkScene(scene: AnyScene, describeError = (e: unknown) => (e instanceof Error ? e.message : String(e))): SceneReport {
	// Problem → the sampled times it happened at, so one bug is reported once.
	const problems = new Map<string, number[]>();
	const report = (problem: string, t?: number) => {
		const times = problems.get(problem) ?? [];
		if (t !== undefined) times.push(t);
		problems.set(problem, times);
	};
	const stateKeys = Object.keys(scene.initialState);
	let last: Frame | null = null;

	const badState = nonJsonPath(scene.initialState, 'state');
	if (badState) report(`\`${badState}\` is not plain JSON data (numbers, strings, booleans, arrays, objects).`);

	for (const t of sampleTimes(scene.duration)) {
		let frame: Frame;
		try {
			frame = evaluateScene(scene, { t });
		} catch (e) {
			report(describeError(e), t);
			continue;
		}
		const svg = renderSvg(frame);
		const bad = /NaN|undefined|Infinity/.exec(svg);
		if (bad) {
			const near = svg.slice(Math.max(0, bad.index - 60), bad.index + 20);
			report(`the output contains ${bad[0]}, near \`…${near}…\`: a coordinate or label is computed from a missing value.`, t);
		}
		for (const h of frame.handles) {
			if (!stateKeys.includes(h.bind)) {
				report(`handle({ bind: '${h.bind}' }) binds to a key missing from \`state\`. Add \`${h.bind}\` to \`state\`.`, t);
			}
		}
		last = frame;
	}

	const when = (times: number[]) =>
		scene.duration > 0 && times.length ? ` (at t = ${times.map((t) => `${+t.toFixed(3)}s`).join(', ')})` : '';
	const texts = last ? [...new Set(last.primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : [])))] : [];
	return {
		problems: [...problems].map(([problem, times]) => problem + when(times)),
		summary: {
			size: scene.size,
			duration: scene.duration,
			loop: scene.loop,
			phases: scene.timeline.phases.map((p) => p.name),
			state: stateKeys,
			handles: [...new Set(last?.handles.map((h) => h.bind) ?? [])],
			checks: { ...last?.checks },
			texts,
			primitives: last?.primitives.length ?? 0
		}
	};
}
