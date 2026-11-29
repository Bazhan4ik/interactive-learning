/**
 * Rejection sensitivity, part 4 (1:15–1:30): what's coming, and a callback.
 *
 * A two-stop roadmap: "① The problem" → "② The solution", the second stop's
 * content still a blurred "???". Then the phone from part 1 buzzes and Sam
 * finally replies "sorry was asleep lol 😴"; the person laughs. Hard cut to
 * the title slide.
 */
import {
	circle,
	colors,
	create,
	defineScene,
	fadeIn,
	grow,
	group,
	arrow,
	arc,
	text,
	vec,
	type Child,
	type Node,
	type Vec2
} from '#engine';
import { chatScreen, expressions, phone, phoneScreen, stickFigure, type ChatMessage } from '#library';

const STOP_1: Vec2 = [-4, 0.2];
const STOP_2: Vec2 = [4, 0.2];

const P = { center: [0, 0], height: 8.4 } as const;

const laughing = { mouth: 1, brows: 0.25, eyes: 0.12 };

/** A numbered stop on the roadmap. */
const stop = (at: Vec2, n: number, color: string): Node =>
	group([circle({ center: at, radius: 0.6, fill: 'currentColor', fillOpacity: 0.15 }), text({ text: n, at, fontSize: 30, fontWeight: 'bold' })], { color });

/** Blurred text: faint copies spread around the centre. */
const blurred = (s: string, at: Vec2, fontSize: number): Child =>
	Array.from({ length: 12 }, (_, i) => {
		const a = (i / 12) * 2 * Math.PI;
		const r = 0.06 + 0.05 * (i % 3);
		return text({ text: s, at: vec.add(at, [r * Math.cos(a), r * Math.sin(a)]), fontSize, fontWeight: 'bold', opacity: 0.16 });
	});

/** Vibration marks on both sides of the phone. */
const buzzMarks = (c: Vec2, p: number): Child =>
	[-1, 1].flatMap((side) =>
		[0, 1].map((k) =>
			arc({
				center: vec.add(c, [side * 1.9, 0]),
				radius: 0.45 + 0.35 * k,
				start: side > 0 ? -0.5 : Math.PI - 0.5,
				end: side > 0 ? 0.5 : Math.PI + 0.5,
				color: colors.yellow,
				strokeWidth: 2.5,
				opacity: p
			})
		)
	);

export default defineScene({
	duration: 15,
	timeline: {
		// 0:00 the roadmap
		stop1: { start: 0.4, duration: 0.6 },
		label1: { start: 0.7, duration: 0.5 },
		focus1: { start: 1.4, duration: 2.2 },
		road: { start: 3.6, duration: 1.4 },
		stop2: { start: 5.0, duration: 0.6 },
		label2: { start: 5.3, duration: 0.5 },
		mystery: { start: 6.0, duration: 0.6 },
		roadOut: { start: 8.4, duration: 0.5 },
		// 0:09 the phone buzzes: Sam replies
		cutToPhone: { start: 9.0, duration: 0 },
		buzz: { start: 9.3, duration: 0.7 },
		reply: { start: 10.0, duration: 0.6 },
		// 0:11.3 the person laughs
		cutToPerson: { start: 11.3, duration: 0 },
		laugh: { start: 11.5, duration: 1.9 },
		// 0:13.6 title slide
		cutToTitle: { start: 13.6, duration: 0 },
		title: { start: 13.6, duration: 0.6 },
		subtitle: { start: 14.0, duration: 0.5 }
	},
	draw: (ctx) => {
		const p = (phase: string) => ctx.p(phase);
		const pop = (phase: string) => ctx.p(phase, 'backOut');
		const cuts = [
			['cutToPhone', 'phone'],
			['cutToPerson', 'person'],
			['cutToTitle', 'title']
		] as const;
		const shot = cuts.reduce<string>((s, [cut, name]) => (p(cut) > 0 ? name : s), 'roadmap');

		const shots: Record<string, () => Child> = {
			roadmap: () => {
				const focus = p('focus1') > 0 && p('focus1') < 1 ? 0.5 + 0.5 * Math.sin(ctx.t * 5) : 0;
				return fadeIn(
					group([
						grow(stop(STOP_1, 1, colors.blue), pop('stop1')),
						focus > 0 && circle({ center: STOP_1, radius: 0.85 + 0.08 * focus, color: colors.blue, strokeWidth: 2, opacity: 0.3 + 0.5 * focus }),
						fadeIn(text({ text: 'The problem', at: vec.add(STOP_1, [0, 1.3]), fontSize: 30 }), p('label1')),
						create(arrow({ from: vec.add(STOP_1, [1.0, 0]), to: vec.add(STOP_2, [-1.0, 0]), dash: [10, 8], color: colors.muted }), p('road')),
						grow(stop(STOP_2, 2, colors.green), pop('stop2')),
						fadeIn(text({ text: 'The solution', at: vec.add(STOP_2, [0, 1.3]), fontSize: 30 }), p('label2')),
						fadeIn(group(blurred('???', vec.add(STOP_2, [0, -1.5]), 40)), p('mystery'))
					]),
					1 - p('roadOut')
				);
			},

			phone: () => {
				const shake: Vec2 = p('buzz') > 0 && p('buzz') < 1 ? [0.08 * Math.sin(ctx.t * 80), 0] : [0, 0];
				const at = { ...P, center: vec.add(P.center, shake) };
				const replied = p('reply') > 0;
				const messages: ChatMessage[] = [
					{ text: 'night! 🌙', from: 'them' },
					{ text: 'good morning! ☀️', from: 'me', status: replied ? 'Read' : 'Delivered 3h ago' },
					{ text: 'sorry was asleep lol 😴', from: 'them', appear: pop('reply') }
				];
				return [
					phone(at),
					chatScreen({ ...phoneScreen(at), contact: 'Sam', messages, draft: '', fontSize: 15 }),
					p('buzz') > 0 && p('buzz') < 1 && buzzMarks(P.center, Math.abs(Math.sin(ctx.t * 18)))
				];
			},

			person: () => {
				const l = p('laugh');
				const bob = l > 0 && l < 1 ? 0.15 * Math.abs(Math.sin(ctx.t * 11)) : 0;
				const at: Vec2 = [0, -11.5 + bob];
				const hand: Vec2 = [2.3, -2.6 + bob];
				const ha = (s: string, c: Vec2, i: number) => {
					const show = Math.min(1, Math.max(0, l * 4 - i));
					return show > 0 && text({ text: s, at: c, fontSize: 30 * Math.min(1, show * 1.6), fontWeight: 'bold', color: colors.yellow, opacity: show });
				};
				return [
					stickFigure({ at, height: 14, expression: l > 0 ? laughing : expressions.happy, look: [0.3, -0.2], rightHand: hand, strokeWidth: 3.5 }),
					phone({ center: vec.add(hand, [0, 0.6]), height: 1.6 }),
					ha('ha', [-3.2, 2.6], 0),
					ha('ha!', [3.4, 3.1], 1),
					ha('haha', [-3.6, 0.9], 2)
				];
			},

			title: () => [
				text({ text: 'Rejection Sensitivity', at: [0, 0.5], fontSize: 60 * pop('title'), fontWeight: 'bold' }),
				fadeIn(text({ text: '① The problem   →   ② The solution', at: [0, -0.9], fontSize: 24, color: colors.muted }), p('subtitle'))
			]
		};

		return shots[shot]();
	}
});
