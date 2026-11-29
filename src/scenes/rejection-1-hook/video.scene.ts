/**
 * Rejection sensitivity, part 1 (0:00–0:25): the unanswered text.
 *
 * A "good morning! ☀️" text goes to Sam. The person smiles and puts the
 * phone down; "1 hour later" they check: still only "Delivered". The
 * "2 hours later" / "3 hours later" cards come faster and faster (hard cuts
 * between the card and the phone). Split screen: the worried person rereads
 * their own message. A thought bubble: "Did I say something wrong?". Ends
 * on "Sound familiar? 🙋".
 *
 * Shots are picked by the last cut (zero-length phase) that has passed.
 */
import { colors, defineScene, fadeIn, group, line, parametric, rect, circle, text, typewrite, vec, type Child, type Vec2 } from '#engine';
import { blendExpressions, chatScreen, estimateTextWidth, expressions, phone, phoneScreen, stickFigure, type ChatMessage } from '#library';

const MESSAGE = 'good morning! ☀️';
const FS = 16; // chat font size, px

const CHAT_PHONE = { center: [0, 0], height: 8.4 } as const;
const SPLIT_PHONE = { center: [3.6, 0], height: 8.4 } as const;

const CLOSE_UP: Vec2 = [0, -11.5]; // feet far below the frame: head and shoulders
const HAND_UP: Vec2 = [2.3, -2.6];
const HAND_DOWN: Vec2 = [1.4, -6.2];
const AT_PHONE: Vec2 = [0.55, -0.6];

const worried = blendExpressions(expressions.concerned, expressions.sad, 0.5);

const earlier: ChatMessage = { text: 'night! 🌙', from: 'them' };

/** The chat on a phone: `appear` pops my message in, `draft` is the input bar. */
function chat(P: { center: Vec2; height: number }, opts: { appear: number; status?: string; draft: string; caret?: boolean }): Child {
	return [
		phone(P),
		chatScreen({
			...phoneScreen(P),
			contact: 'Sam',
			messages: [earlier, { text: MESSAGE, from: 'me', status: opts.status, appear: opts.appear }],
			draft: opts.draft,
			caret: opts.caret,
			fontSize: FS
		})
	];
}

/** Where my last bubble sits on a `chat(P, ...)` with a status line (same layout rules as `chatScreen`). */
function lastBubble(P: { center: Vec2; height: number }, px: (n: number) => number) {
	const s = phoneScreen(P);
	const bottom = s.center[1] - s.height / 2;
	const barH = 0.075 * s.height;
	const anchorY = bottom + 0.035 * s.height + barH + 0.03 * s.height;
	const w = px(estimateTextWidth(MESSAGE, FS) + 1.6 * FS);
	const h = px(2.1 * FS);
	const right = s.center[0] + s.width / 2 - 0.06 * s.width;
	return { center: [right - w / 2, anchorY + px(FS * 0.75 * 1.7) + h / 2] as Vec2, width: w, height: h };
}

/** A cloud outline: an ellipse with rounded bumps. */
const cloud = (center: Vec2, rx: number, ry: number) =>
	parametric({
		f: (t) => {
			const k = 1 + 0.09 * Math.abs(Math.sin(7 * t));
			return [center[0] + rx * k * Math.cos(t), center[1] + ry * k * Math.sin(t)];
		},
		range: [0, 2 * Math.PI],
		samples: 160
	});

export default defineScene({
	duration: 25,
	timeline: {
		// 0:00 the text is typed and sent
		type: { start: 0.5, duration: 1.6 },
		send: { start: 2.3, duration: 0.6 },
		delivered: { start: 3.0, duration: 0.4 },
		// 0:04 the person, smiling, puts the phone down
		cutToPerson: { start: 4.0, duration: 0 },
		putDown: { start: 4.8, duration: 1.0 },
		// 0:06.6 "1 hour later"
		fadeOut: { start: 6.6, duration: 0.5 },
		card: { start: 7.1, duration: 0.4 },
		cardOut: { start: 8.3, duration: 0.3 },
		fadeIn: { start: 8.6, duration: 0.4 },
		pullOut: { start: 9.0, duration: 0.8 },
		smileFades: { start: 9.8, duration: 1.0 },
		// 0:11 the phone: "Delivered 1h ago"
		cutToChat1: { start: 11.0, duration: 0 },
		// faster and faster
		cutToCard2: { start: 12.6, duration: 0 },
		card2: { start: 12.6, duration: 0.3 },
		cutToChat2: { start: 13.6, duration: 0 },
		cutToCard3: { start: 14.3, duration: 0 },
		card3: { start: 14.3, duration: 0.2 },
		// 0:14.9 split screen: rereading
		cutToReread: { start: 14.9, duration: 0 },
		scroll: { start: 15.3, duration: 1.0 },
		reread: { start: 16.4, duration: 3.0 },
		// 0:19.6 the thought
		cutToThought: { start: 19.6, duration: 0 },
		bubble: { start: 20.0, duration: 0.6 },
		thought: { start: 20.5, duration: 1.3 },
		// 0:22.6 "Sound familiar?"
		toEnd: { start: 22.6, duration: 0.6 },
		familiar: { start: 23.2, duration: 0.6 }
	},
	draw: (ctx) => {
		const p = (phase: string) => ctx.p(phase);
		const cuts = [
			['cutToPerson', 'person'],
			['cutToChat1', 'chat'],
			['cutToCard2', 'card2'],
			['cutToChat2', 'chat'],
			['cutToCard3', 'card3'],
			['cutToReread', 'reread'],
			['cutToThought', 'thought']
		] as const;
		const shot = cuts.reduce<string>((s, [cut, name]) => (p(cut) > 0 ? name : s), 'chat');

		const hoursLater = p('cutToCard3') > 0 ? 3 : p('cutToChat2') > 0 ? 2 : p('cutToChat1') > 0 ? 1 : 0;
		const status = p('delivered') > 0 ? (hoursLater ? `Delivered ${hoursLater}h ago` : 'Delivered') : undefined;

		const shots: Record<string, () => Child> = {
			chat: () =>
				chat(CHAT_PHONE, {
					appear: ctx.p('send', 'backOut'),
					status,
					draft: p('send') > 0 ? '' : typewrite(MESSAGE, ctx.p('type', 'linear')),
					caret: p('type') > 0 && p('send') === 0
				}),

			person: () => {
				const down = p('putDown') - p('pullOut');
				const hand = vec.lerp(HAND_UP, HAND_DOWN, down);
				const holding = p('putDown') < 1 || p('pullOut') > 0;
				const mood = p('fadeOut') >= 1 ? blendExpressions(expressions.happy, expressions.neutral, p('smileFades')) : expressions.happy;
				return [
					stickFigure({ at: CLOSE_UP, height: 14, expression: mood, look: vec.lerp(AT_PHONE, [0, 0], down), rightHand: hand, strokeWidth: 3.5 }),
					holding && phone({ center: vec.add(hand, [0, 0.6]), height: 1.6 })
				];
			},

			card2: () => text({ text: '2 hours later', at: [0, 0], fontSize: 44 * ctx.p('card2', 'backOut') }),
			card3: () => text({ text: '3 hours later', at: [0, 0], fontSize: 50 * ctx.p('card3', 'backOut'), fontWeight: 'bold' }),

			reread: () => {
				const r = p('reread');
				const sweep = (r * 3) % 1; // three passes over the message
				const look: Vec2 = r > 0 && r < 1 ? [0.25 + 0.5 * sweep, -0.35] : [0.6, -0.4];
				const s = phoneScreen(SPLIT_PHONE);
				const scroll = p('scroll');
				const thumbY = s.center[1] + 1.4 - 2.8 * scroll;
				const b = lastBubble(SPLIT_PHONE, ctx.px);
				return [
					stickFigure({ at: [-4.6, -11.5], height: 14, expression: worried, look, strokeWidth: 3.5 }),
					line({ from: [-0.6, -3.6], to: [-0.6, 3.6], color: colors.faint, strokeWidth: 2 }),
					chat(SPLIT_PHONE, { appear: 1, status: 'Delivered 3h ago', draft: '' }),
					// a thumb drags down: scrolling up through the chat
					scroll > 0 &&
						scroll < 1 &&
						circle({ center: [s.center[0] + 0.3, thumbY], radius: 0.42, color: colors.muted, fill: 'currentColor', fillOpacity: 0.25, strokeWidth: 1.5 }),
					scroll > 0 &&
						line({
							from: [s.center[0] + s.width / 2 - 0.12, s.center[1] - 0.6 + 1.8 * scroll],
							to: [s.center[0] + s.width / 2 - 0.12, s.center[1] + 0.6 + 1.8 * scroll],
							color: colors.muted,
							strokeWidth: 3,
							opacity: 1 - p('reread')
						}),
					// rereading the message, again and again
					r > 0 &&
						rect({
							...b,
							width: b.width + 0.16,
							height: b.height + 0.12,
							cornerRadius: (b.height + 0.12) / 2,
							color: colors.yellow,
							strokeWidth: 2,
							dash: [6, 5],
							opacity: Math.min(1, r * 8) * (0.55 + 0.45 * Math.cos(sweep * 2 * Math.PI))
						})
				];
			},

			thought: () => {
				const at: Vec2 = [-4.2, -4.3];
				const hand: Vec2 = [-3.0, -0.6];
				const pop = ctx.p('bubble', 'backOut');
				return [
					stickFigure({ at, height: 6.6, expression: worried, look: [0.5, -0.7], rightHand: hand }),
					phone({ center: vec.add(hand, [0, 0.35]), height: 0.9 }),
					pop > 0 &&
						group(
							[
								circle({ center: [-2.7, 2.45], radius: 0.12 }),
								circle({ center: [-2.1, 2.85], radius: 0.2 }),
								cloud([2.4, 2.6], 3.7 * Math.min(pop, 1.1), 1.15 * Math.min(pop, 1.1)),
								text({ text: typewrite('Did I say something wrong?', ctx.p('thought', 'linear')), at: [2.4, 2.6], fontSize: 22 })
							],
							{ opacity: Math.min(1, pop * 2) }
						)
				];
			}
		};

		const card = fadeIn(text({ text: '1 hour later', at: [0, 0], fontSize: 40 }), p('card') - p('cardOut'));
		const world = shots[shot]();
		const visible = 1 - p('fadeOut') + p('fadeIn') - p('toEnd');

		return [
			fadeIn(group(world), visible),
			card,
			fadeIn(text({ text: 'Sound familiar? 🙋', at: [0, 0], fontSize: 52 * ctx.p('familiar', 'backOut'), fontWeight: 'bold' }), p('familiar'))
		];
	}
});
