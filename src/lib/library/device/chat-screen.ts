/**
 * A texting app screen: contact name at the top, message bubbles stacked up
 * from the bottom, and (if there is a `draft`) an input bar with what is
 * being typed.
 *
 * The screen's frame is in world units (`center`, `width`, `height`): the
 * whole view, or a phone's screen from `phoneScreen`. Bubbles and text are sized in px around the text
 * (which is estimated, not measured), so keep messages short: only the last
 * few fit on screen.
 */
import { clamp, colors, defineObject, geometry, group, line, marker, polyline, rect, circle, text, type Child, type Vec2 } from '#engine';
import { estimateTextWidth } from '../math/label';

export interface ChatMessage {
	text: string;
	/** `'me'`: on the right, coloured. `'them'`: on the left. */
	from: 'me' | 'them';
	/** Small line under the bubble, e.g. `'Delivered'` or `'Sent 1 hour ago'`. */
	status?: string;
	/**
	 * 0–1: how far the message has come in. It rises from below and fades in;
	 * earlier messages make room. Values past 1 overshoot, so
	 * `ctx.p('send', 'backOut')` pops it up. Default 1.
	 */
	appear?: number;
}

export interface ChatScreenParams {
	/** Screen area (world units): the view, e.g. `{ center: [0, 0], width: 16, height: 9 }`, or `...phoneScreen(P)`. */
	center: Vec2;
	width: number;
	height: number;
	/** Name in the header. */
	contact: string;
	/** Oldest first; the last one sits at the bottom (above the input bar, if any). */
	messages: readonly ChatMessage[];
	/** Text in the input bar; omit for no input bar. `''` shows a placeholder. Animate typing with `typewrite(text, p)`. */
	draft?: string;
	/** Show a text cursor after the draft. */
	caret?: boolean;
	/** Colour of my bubbles and the send button. Default `colors.blue`. */
	accent?: string;
	/** Message font size in px. Default 15. */
	fontSize?: number;
}

export const chatScreen = defineObject<ChatScreenParams>(
	{
		name: 'chatScreen',
		category: 'device',
		description:
			'A minimal texting app: contact name, message bubbles with optional status lines ("Sent 1 hour ago"), and an optional input bar with a draft. Fill the view with it, or put it on a `phone` with `phoneScreen`; pop new messages in with `appear` and type with `typewrite`.',
		usage: `// full screen: just the name and the messages
chatScreen({
	center: [0, 0], width: 10, height: 9,
	contact: 'Friend',
	messages: [{ text: 'Hey!', from: 'me', appear: ctx.p('send', 'backOut') }],
	fontSize: 22
})
// on a phone, with an input bar
const P = { center: [0, 0], height: 8.4 } as const;
chatScreen({
	...phoneScreen(P),
	contact: 'Sam',
	messages: [{ text: 'Hey!', from: 'me', status: 'Delivered', appear: ctx.p('send') }],
	draft: typewrite('See you soon', ctx.p('type', 'linear')),
	caret: true
})`,
		example: (chatScreen) =>
			chatScreen({
				center: [0, 0],
				width: 4,
				height: 7.6,
				contact: 'Sam',
				messages: [
					{ text: 'Lunch?', from: 'them' },
					{ text: 'Sure!', from: 'me', status: 'Read' }
				],
				draft: 'See you'
			})
	},
	({ center, width, height, contact, messages, draft, caret = false, accent = colors.blue, fontSize: fs = 15, color = colors.foreground }) => {
		if (!(width > 0 && height > 0)) throw new Error(`width and height must be > 0, got ${width} × ${height}`);
		const [cx, cy] = center;
		const left = cx - width / 2;
		const right = cx + width / 2;
		const top = cy + height / 2;
		const bottom = cy - height / 2;
		const margin = 0.06 * width;

		const header = text({ text: contact, at: [cx, top - 0.055 * height], fontSize: fs * 1.05, fontWeight: 600 });

		// input bar (only with a draft)
		const barH = 0.075 * height;
		const barY = bottom + 0.035 * height + barH / 2;
		const sendR = barH * 0.42;
		const sendX = right - margin - sendR;
		const fieldLeft = left + margin;
		const fieldRight = sendX - sendR - 0.03 * width;
		const typing = !!draft;
		const bar = draft !== undefined && [
			rect({ center: [(fieldLeft + fieldRight) / 2, barY], width: fieldRight - fieldLeft, height: barH, cornerRadius: barH / 2, strokeWidth: 1.5, strokeOpacity: 0.5 }),
			text({
				text: typing || caret ? `${draft}${caret ? '|' : ''}` : 'Message',
				at: [fieldLeft, barY],
				offset: [fs * 0.8, 0],
				anchor: 'start',
				fontSize: fs,
				...(!typing && !caret && { color: colors.muted })
			}),
			group(
				[
					circle({ center: [sendX, barY], radius: sendR, ...(typing && { fill: 'currentColor', fillOpacity: 0.25 }) }),
					line({ from: [sendX, barY - sendR * 0.45], to: [sendX, barY + sendR * 0.45] }),
					polyline({ points: [[sendX - sendR * 0.35, barY + sendR * 0.1], [sendX, barY + sendR * 0.45], [sendX + sendR * 0.35, barY + sendR * 0.1]] })
				],
				{ color: typing ? accent : colors.muted }
			)
		];

		// messages, stacked upwards (in px) from the bottom or just above the input bar
		const anchorY = draft !== undefined ? barY + barH / 2 + 0.03 * height : bottom + 0.05 * height;
		const padX = fs * 0.8;
		const bubbleH = fs * 2.1;
		const statusSize = fs * 0.75;
		const gap = fs * 0.6;
		let y = 0;
		const bubbles: Child[] = [];
		for (const m of [...messages].reverse()) {
			const appear = m.appear ?? 1;
			const shown = clamp(appear, 0, 1);
			const statusH = m.status ? statusSize * 1.7 : 0;
			const blockH = bubbleH + statusH + gap;
			if (appear > 0) {
				const mine = m.from === 'me';
				const side = mine ? -1 : 1;
				const at: Vec2 = [mine ? right - margin : left + margin, anchorY];
				const base = y - (1 - appear) * bubbleH * 2; // rises from below
				const w = estimateTextWidth(m.text, fs) + 2 * padX;
				const bubbleY = base + statusH + bubbleH / 2;
				bubbles.push(
					group(
						[
							marker({
								at,
								path: geometry.rectPath([(side * w) / 2, bubbleY], w, bubbleH, bubbleH / 2),
								color: mine ? accent : colors.muted,
								fill: 'currentColor',
								fillOpacity: mine ? 0.25 : 0.12,
								strokeWidth: 1.5
							}),
							text({ text: m.text, at, offset: [(side * w) / 2, bubbleY], fontSize: fs }),
							m.status &&
								text({
									text: m.status,
									at,
									offset: [side * fs * 0.3, base + statusH / 2],
									anchor: mine ? 'end' : 'start',
									fontSize: statusSize,
									color: colors.muted
								})
						],
						{ opacity: shown }
					)
				);
			}
			y += blockH * shown;
		}

		return group([header, bubbles, bar], { color });
	}
);
