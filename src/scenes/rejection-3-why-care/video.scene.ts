/**
 * Rejection sensitivity, part 3 (0:45–1:15): why it matters.
 *
 * A row of faces all turn sad (everyone deals with rejection). The research
 * quote types itself out. A counter ticks up to "75 studies" beside a growing
 * stack of papers; "depression", "anxiety" and "loneliness" fade in. A quick
 * montage of student life in hard cuts: the "Bio Project 📚" group chat, a new
 * contact being saved, a heart. It ends on a single "ok." with a smiling and
 * an annoyed face on either side and a big "?" between them: same message,
 * no way to tell the tone.
 */
import {
	circle,
	colors,
	create,
	defineScene,
	fadeIn,
	grow,
	group,
	line,
	parametric,
	rect,
	stagger,
	text,
	typewrite,
	vec,
	type Child,
	type Vec2
} from '#engine';
import { blendExpressions, chatScreen, expressions, face, phone, phoneScreen } from '#library';

const P = { center: [0, 0], height: 8.4 } as const;
const FS = 15;

const QUOTE = ['“remarkably hard to find situations', 'in which rejection isn’t painful”'];
const OUTCOMES = [
	{ text: 'depression', color: colors.blue },
	{ text: 'anxiety', color: colors.orange },
	{ text: 'loneliness', color: colors.purple }
];

const annoyed = { mouth: -0.45, brows: -0.75, eyes: 0.6 };

/** A heart, `size` world units wide. */
const heart = (c: Vec2, size: number) =>
	parametric({
		f: (t) => {
			const x = 16 * Math.sin(t) ** 3;
			const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
			return vec.add(c, vec.scale([x, y + 2], size / 34));
		},
		range: [0, 2 * Math.PI],
		samples: 120,
		color: colors.pink,
		fill: 'currentColor',
		fillOpacity: 0.3
	});

/** A text field with a label above it. */
const field = (label: string, value: string, c: Vec2, width: number): Child => [
	text({ text: label, at: vec.add(c, [-width / 2, 0.42]), anchor: 'start', fontSize: 11, color: colors.muted }),
	rect({ center: c, width, height: 0.5, cornerRadius: 0.1, strokeWidth: 1.5, strokeOpacity: 0.6 }),
	text({ text: value, at: vec.add(c, [-width / 2 + 0.15, 0]), anchor: 'start', fontSize: 14 })
];

export default defineScene({
	duration: 30,
	timeline: {
		// 0:00 everyone deals with rejection
		crowd: { start: 0.3, duration: 1.0 },
		crowdSad: { start: 1.5, duration: 1.2 },
		crowdOut: { start: 2.9, duration: 0.4 },
		// 0:03.4 the quote
		quote: { start: 3.4, duration: 5.0 },
		source: { start: 8.4, duration: 0.4 },
		quoteOut: { start: 9.0, duration: 0.4 },
		// 0:09.5 75 studies
		count: { start: 9.5, duration: 2.5 },
		outcomes: { start: 12.0, duration: 2.0 },
		statsOut: { start: 14.4, duration: 0.5 },
		// 0:15 montage
		cutToGroup: { start: 15.0, duration: 0 },
		groupMessages: { start: 15.3, duration: 1.8 },
		cutToContact: { start: 17.6, duration: 0 },
		typeName: { start: 17.9, duration: 0.7 },
		typeNumber: { start: 18.7, duration: 0.5 },
		save: { start: 19.3, duration: 0.3 },
		cutToHeart: { start: 19.9, duration: 0 },
		heartMessage: { start: 20.2, duration: 0.5 },
		heartPop: { start: 20.6, duration: 0.6 },
		// 0:21.7 "ok."
		cutToOk: { start: 21.7, duration: 0 },
		ok: { start: 22.0, duration: 0.6 },
		smiling: { start: 23.2, duration: 0.6 },
		annoyed: { start: 23.9, duration: 0.6 },
		question: { start: 24.9, duration: 0.6 }
	},
	draw: (ctx) => {
		const p = (phase: string) => ctx.p(phase);
		const pop = (phase: string) => ctx.p(phase, 'backOut');
		const cuts = [
			['cutToGroup', 'group'],
			['cutToContact', 'contact'],
			['cutToHeart', 'heart'],
			['cutToOk', 'ok']
		] as const;
		const shot = cuts.reduce<string>((s, [cut, name]) => (p(cut) > 0 ? name : s), 'stats');

		const shots: Record<string, () => Child> = {
			stats: () => {
				const crowd = fadeIn(
					group(
						Array.from({ length: 9 }, (_, i) =>
							grow(
								face({
									center: [(i - 4) * 1.6, 0],
									radius: 0.55,
									expression: blendExpressions(expressions.neutral, expressions.sad, stagger(p('crowdSad'), i, 9, 0.6))
								}),
								stagger(p('crowd'), i, 9, 0.6)
							)
						),
						{ strokeWidth: 2.5 }
					),
					1 - p('crowdOut')
				);

				const q = p('quote');
				const quote = fadeIn(
					group([
						...QUOTE.map((line, i) =>
							text({ text: typewrite(line, stagger(q, i, 2, 0)), at: [0, 0.9 - i * 1.0], fontSize: 34, fontFamily: 'serif', fontStyle: 'italic' })
						),
						fadeIn(text({ text: '— researchers', at: [4.6, -1.3], anchor: 'end', fontSize: 20, color: colors.muted }), p('source'))
					]),
					1 - p('quoteOut')
				);

				const c = ctx.p('count', 'easeOut');
				const papers = Math.round(18 * c);
				const stack = Array.from({ length: papers }, (_, i) =>
					rect({
						center: [-3.6 + 0.12 * Math.sin(i * 2.3), -2.6 + i * 0.2],
						width: 2.6,
						height: 0.16,
						cornerRadius: 0.03,
						fill: colors.background,
						strokeWidth: 1.5
					})
				);
				const stats = fadeIn(
					group([
						stack,
						text({ text: String(Math.round(75 * c)), at: [1.7, 1.6], anchor: 'end', fontSize: 84, fontWeight: 'bold', color: colors.yellow }),
						text({ text: 'studies', at: [2.0, 1.5], anchor: 'start', fontSize: 40 }),
						OUTCOMES.map((o, i) =>
							fadeIn(text({ text: o.text, at: [2.2, -0.4 - i * 0.95], fontSize: 30, color: o.color }), stagger(p('outcomes'), i, 3, 0.3))
						)
					]),
					p('count') > 0 ? 1 - p('statsOut') : 0
				);
				return [crowd, p('quote') > 0 && quote, stats];
			},

			group: () => [
				phone(P),
				chatScreen({
					...phoneScreen(P),
					contact: 'Bio Project 📚',
					messages: [
						{ text: 'who does slides?', from: 'them', appear: stagger(ctx.p('groupMessages', 'backOut'), 0, 3, 0.2) },
						{ text: 'I’ll do intro', from: 'them', appear: stagger(ctx.p('groupMessages', 'backOut'), 1, 3, 0.2) },
						{ text: 'poster’s mine!', from: 'me', appear: stagger(ctx.p('groupMessages', 'backOut'), 2, 3, 0.2) }
					],
					fontSize: FS
				})
			],

			contact: () => {
				const s = phoneScreen(P);
				const top = s.center[1] + s.height / 2;
				const saved = p('save');
				return [
					phone(P),
					text({ text: 'New Contact', at: [0, top - 0.4], fontSize: 16, fontWeight: 600 }),
					circle({ center: [0, top - 1.6], radius: 0.75, strokeWidth: 2 }),
					circle({ center: [0, top - 1.4], radius: 0.25, strokeWidth: 2 }),
					parametric({ f: (t) => [0.45 * Math.cos(t), top - 2.15 + 0.4 * Math.sin(t)], range: [0.15 * Math.PI, 0.85 * Math.PI], strokeWidth: 2 }),
					field('Name', typewrite('Jordan', ctx.p('typeName', 'linear')), [0, top - 3.1], 3.0),
					field('Phone', typewrite('555 0142', ctx.p('typeNumber', 'linear')), [0, top - 4.2], 3.0),
					rect({
						center: [0, top - 5.5],
						width: 1.8,
						height: 0.6,
						cornerRadius: 0.3,
						color: saved > 0 ? colors.green : colors.blue,
						fill: 'currentColor',
						fillOpacity: 0.2 + 0.3 * saved,
						strokeWidth: 1.5
					}),
					text({ text: saved > 0 ? 'Saved ✓' : 'Save', at: [0, top - 5.5], fontSize: 15, color: saved > 0 ? colors.green : colors.foreground })
				];
			},

			heart: () => {
				const beat = 1 + 0.06 * Math.max(0, Math.sin(ctx.t * 9)) * p('heartPop');
				return [
					phone(P),
					chatScreen({
						...phoneScreen(P),
						contact: 'Alex',
						messages: [
							{ text: 'had fun tonight :)', from: 'me' },
							{ text: '❤️', from: 'them', appear: pop('heartMessage') }
						],
						fontSize: FS
					}),
					grow(heart([4.6, 1.2], 2.4 * beat), pop('heartPop'))
				];
			},

			ok: () => {
				const breathe = (phase: number) => (p('question') >= 1 ? 0.6 + 0.4 * (0.5 + 0.5 * Math.cos(ctx.t * Math.PI + phase)) : 1);
				const bubble = grow(
					group([
						rect({ center: [0, 2.3], width: 2.6, height: 1.2, cornerRadius: 0.6, color: colors.muted, fill: 'currentColor', fillOpacity: 0.15, strokeWidth: 2 }),
						text({ text: 'ok.', at: [0, 2.3], fontSize: 40 })
					]),
					pop('ok')
				);
				const side = (x: number, phase: string, expression: typeof annoyed, color: string, shift: number) =>
					p(phase) > 0 &&
					group(
						[
							create(line({ from: [x * 0.25, 1.6], to: [x * 0.8, 0.1], dash: [6, 6], color: colors.muted, strokeWidth: 2 }), p(phase)),
							grow(face({ center: [x, -1.3], radius: 1.3, expression, color }), pop(phase))
						],
						{ opacity: breathe(shift) }
					);
				return [
					bubble,
					side(-4.5, 'smiling', expressions.happy, colors.green, 0),
					side(4.5, 'annoyed', annoyed, colors.red, Math.PI),
					text({ text: '?', at: [0, -1.3], fontSize: 120 * pop('question'), fontWeight: 'bold', color: colors.yellow })
				];
			}
		};

		return shots[shot]();
	}
});
