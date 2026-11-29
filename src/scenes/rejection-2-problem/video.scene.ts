/**
 * Rejection sensitivity, part 2 (0:25–0:45): naming the problem.
 *
 * The anxious person from part 1 fidgets, then freezes; the title
 * "Rejection Sensitivity" drops in. Three icons pop up one at a time: a
 * crystal ball ("Expect it"), a magnifying glass over the unanswered text
 * ("See it where it isn't") and a burst ("Overreact"). Then two stick
 * figures appear, holding a rope between them, and the rope starts to fray:
 * the strands bulge apart in the middle and two of them snap.
 */
import {
	circle,
	colors,
	create,
	defineScene,
	fadeIn,
	grow,
	group,
	lerp,
	line,
	mix,
	parametric,
	polygon,
	rect,
	text,
	vec,
	type Child,
	type Node,
	type Vec2
} from '#engine';
import { blendExpressions, expressions, phone, stickFigure } from '#library';

const worried = blendExpressions(expressions.concerned, expressions.sad, 0.5);

const ICON_Y = 0.5;
const LABEL_Y = -1.5;

/** Crystal ball: a glass sphere with a swirl, on a stand. */
const crystalBall = (c: Vec2): Node =>
	group(
		[
			circle({ center: c, radius: 1, fill: 'currentColor', fillOpacity: 0.15 }),
			parametric({ f: (t) => vec.add(c, [0.45 * t * Math.cos(9 * t), 0.45 * t * Math.sin(9 * t)]), range: [0.15, 1], strokeWidth: 2 }),
			polygon({ points: [vec.add(c, [-0.75, -1.25]), vec.add(c, [0.75, -1.25]), vec.add(c, [0.5, -0.85]), vec.add(c, [-0.5, -0.85])] }),
			polygon({ points: star(vec.add(c, [0.55, 0.55]), 0.22, 0.08, 4), fill: 'currentColor', stroke: 'none', color: colors.foreground })
		],
		{ color: colors.purple }
	);

/** Points of a star with `n` spikes. */
function star(c: Vec2, outer: number, inner: number, n: number): Vec2[] {
	return Array.from({ length: 2 * n }, (_, i) => {
		const a = (i * Math.PI) / n + Math.PI / 2;
		const r = i % 2 ? inner : outer;
		return vec.add(c, [r * Math.cos(a), r * Math.sin(a)]);
	});
}

/** The unanswered text, with a magnifying glass `sweep` (0–1) across it. */
const magnified = (c: Vec2, sweep: number): Child => {
	const glass = vec.add(c, [lerp(-0.9, 0.8, sweep), 0.05 + 0.25 * Math.sin(sweep * Math.PI)]);
	return [
		rect({ center: c, width: 2.9, height: 0.62, cornerRadius: 0.31, color: colors.blue, fill: 'currentColor', fillOpacity: 0.25, strokeWidth: 1.5 }),
		text({ text: 'good morning! ☀️', at: c, fontSize: 15 }),
		text({ text: 'Delivered 3h ago', at: vec.add(c, [1.4, -0.55]), anchor: 'end', fontSize: 11, color: colors.muted }),
		group(
			[
				circle({ center: glass, radius: 0.62, fill: 'currentColor', fillOpacity: 0.08, strokeWidth: 4 }),
				line({ from: vec.add(glass, [0.44, -0.44]), to: vec.add(glass, [1.05, -1.05]), strokeWidth: 7 })
			],
			{ color: colors.teal }
		)
	];
};

/** A burst: a spiky star with a smaller one inside. */
const burst = (c: Vec2, shake: number): Child => {
	const at = vec.add(c, [0.06 * shake, 0]);
	return [
		polygon({ points: star(at, 1.25, 0.6, 9), color: colors.orange, fill: 'currentColor', fillOpacity: 0.2 }),
		polygon({ points: star(at, 0.62, 0.32, 7), color: colors.red, fill: 'currentColor', fillOpacity: 0.35 })
	];
};

const LEFT_HAND: Vec2 = [-2.9, -0.9];
const RIGHT_HAND: Vec2 = [2.9, -0.9];

/**
 * A rope of three twisted strands from LEFT_HAND to RIGHT_HAND. `fray` (0–1)
 * spreads the strands in the middle; `snaps[i]` (0–1) breaks strand i there,
 * its loose ends drooping.
 */
function rope(fray: number, snaps: readonly number[], color: string): Node {
	const along = (s: number): Vec2 => [lerp(LEFT_HAND[0], RIGHT_HAND[0], s), LEFT_HAND[1] - 0.3 * Math.sin(Math.PI * s)];
	const bump = (s: number) => Math.exp(-(((s - 0.5) / 0.08) ** 2));
	const strand = (i: number, from: number, to: number, snap: number) =>
		parametric({
			f: (s) => {
				const [x, y] = along(s);
				const width = 0.07 + 0.32 * fray * bump(s);
				const twist = width * Math.sin(2 * Math.PI * 11 * s + (i * 2 * Math.PI) / 3);
				const droop = 0.45 * snap * Math.max(0, 1 - Math.abs(s - 0.5) / 0.14) ** 2;
				return [x, y + twist - droop];
			},
			range: [from, to],
			samples: 140
		});
	const strands = [0, 1, 2].flatMap((i) => {
		const snap = snaps[i] ?? 0;
		if (snap <= 0) return [strand(i, 0, 1, 0)];
		const gap = 0.012 + 0.02 * snap;
		return [strand(i, 0, 0.5 - gap, snap), strand(i, 0.5 + gap, 1, snap)];
	});
	const fibers = Array.from({ length: 7 }, (_, k) => {
		const a = (k / 7) * 2 * Math.PI + 0.4;
		const root = along(0.5 + (k - 3) * 0.012);
		return line({ from: root, to: vec.add(root, [0.32 * fray * Math.cos(a), 0.32 * fray * Math.sin(a)]), strokeWidth: 1.5 });
	});
	return group([strands, fray > 0.05 && fibers], { color, strokeWidth: 2.5 });
}

export default defineScene({
	duration: 20,
	timeline: {
		// 0:00 the anxious person fidgets, then freezes; the title drops in
		freeze: { start: 0.9, duration: 0.3 },
		title: { start: 1.2, duration: 0.8 },
		personOut: { start: 2.8, duration: 0.5 },
		// 0:03.5 the three parts, one at a time
		expect: { start: 3.5, duration: 0.6 },
		see: { start: 5.5, duration: 0.6 },
		glass: { start: 5.9, duration: 1.6 },
		overreact: { start: 7.5, duration: 0.6 },
		shake: { start: 7.5, duration: 1.2 },
		iconsOut: { start: 9.8, duration: 0.5 },
		// 0:10.4 two people and a rope
		people: { start: 10.4, duration: 0.8 },
		rope: { start: 11.2, duration: 1.3 },
		// 0:14 the rope frays
		fray: { start: 14.0, duration: 5.0 },
		snap1: { start: 15.6, duration: 0.5 },
		snap2: { start: 17.6, duration: 0.5 }
	},
	draw: (ctx) => {
		const p = (phase: string) => ctx.p(phase);
		const pop = (phase: string) => ctx.p(phase, 'backOut');

		// the anxious person: fidgeting until it freezes
		const jitter = (1 - p('freeze')) * 0.05 * Math.sin(ctx.t * 37);
		const personAt: Vec2 = [jitter, -4.3];
		const hand: Vec2 = vec.add(personAt, [1.2, 3.7]);
		const person = fadeIn(
			group(
				[
					stickFigure({ at: personAt, height: 6.6, expression: worried, look: [0.5, -0.7], rightHand: hand }),
					phone({ center: vec.add(hand, [0, 0.35]), height: 0.9 })
				],
				{ color: mix(colors.foreground, colors.blue, 0.45 * p('freeze')) }
			),
			1 - p('personOut')
		);

		const title = text({
			text: 'Rejection Sensitivity',
			at: [0, lerp(6, 3.4, pop('title'))],
			fontSize: 44,
			fontWeight: 'bold'
		});

		const label = (s: string, x: number, phase: string) => fadeIn(text({ text: s, at: [x, LABEL_Y], fontSize: 24 }), p(phase));
		const shake = p('shake') < 1 ? Math.sin(ctx.t * 60) * (1 - p('shake')) : 0;
		const icons = fadeIn(
			group([
				grow(crystalBall([-5, ICON_Y + 0.2]), pop('expect')),
				label('Expect it', -5, 'expect'),
				grow(group(magnified([0, ICON_Y], p('glass'))), pop('see')),
				label('See it where it isn’t', 0, 'see'),
				grow(group(burst([5, ICON_Y], shake)), pop('overreact')),
				label('Overreact', 5, 'overreact')
			]),
			1 - p('iconsOut')
		);

		const f = p('fray');
		const people = fadeIn(
			group([
				stickFigure({
					at: [-4.6, -3.6],
					height: 5,
					expression: blendExpressions(expressions.concerned, worried, f),
					look: [0.6, -0.5],
					rightHand: LEFT_HAND
				}),
				stickFigure({
					at: [4.6, -3.6],
					height: 5,
					expression: blendExpressions(expressions.neutral, expressions.concerned, f),
					look: [-0.6, -0.5],
					leftHand: RIGHT_HAND
				}),
				text({ text: 'Sam', at: [4.6, -4.1], fontSize: 18, color: colors.muted })
			]),
			p('people')
		);
		const ropeNode = create(rope(f, [p('snap1'), 0, p('snap2')], mix(colors.yellow, colors.red, 0.75 * f)), ctx.p('rope', 'linear'));

		return [person, title, icons, people, ropeNode];
	}
});
