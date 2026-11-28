/**
 * Box-and-arrow diagrams: `box` draws a labelled box, `connector` an arrow
 * between two boxes (edge to edge) or points. Use them for structure that has
 * no geometry: the steps of a proof, a method, a classification.
 *
 * Text is not measured, so boxes have an explicit size. Keep the geometry of
 * each box in a constant and pass it to both:
 *
 *   const A = { at: [0, 2], width: 3, height: 0.8 } as const;
 *   box({ ...A, text: '3z + 2 = 4i' }), connector({ from: A, to: B })
 */
import { arrow, colors, defineObject, group, rect, text, vec, type Vec2 } from '#engine';

/** Where a box is: centre and size in world units. */
export interface BoxShape {
	at: Vec2;
	width: number;
	height: number;
}

export interface BoxParams extends BoxShape {
	/** One line, or several lines stacked around the centre. Make the box wide enough: text is not measured. */
	text?: string | readonly string[];
	/** Text colour. Default: the foreground colour; the box outline and tint use `color`. */
	textColor?: string;
	/** Opacity of the tint inside the box (0 = none). Default 0.12. */
	tint?: number;
	/** Corner radius in world units. Default 0.12. */
	cornerRadius?: number;
}

export const box = defineObject<BoxParams>(
	{
		name: 'box',
		category: 'diagram',
		description:
			'A rounded, tinted box with one or more centred lines of text, for box-and-arrow diagrams (proof steps, methods). Size it by hand: text is not measured (about 0.5 × fontSize px per character). Connect boxes with `connector`.',
		usage: `const A = { at: [0, 2], width: 3.2, height: 0.8 } as const;
box({ ...A, text: '3z + 2 = 4i', color: colors.blue, fontFamily: 'serif' })
box({ at: [0, 0], width: 5, height: 1.2, text: ['first line', 'second line'] })`,
		example: (box) => box({ at: [0, 0], width: 4, height: 1.2, text: ['z = x + yi', 'standard form'], color: colors.blue })
	},
	({ at, width, height, text: content, textColor = colors.foreground, tint = 0.12, cornerRadius = 0.12, fontSize = 16, color = colors.muted }) => {
		if (!(width > 0 && height > 0)) throw new Error(`width and height must be > 0, got ${width} × ${height}`);
		const lines = content === undefined ? [] : typeof content === 'string' ? [content] : content;
		const lineHeight = fontSize * 1.35;
		return group(
			[
				rect({ center: at, width, height, cornerRadius, fill: 'currentColor', fillOpacity: tint, strokeWidth: 1.5 }),
				lines.map((line, i) =>
					text({ text: line, at, offset: [0, ((lines.length - 1) / 2 - i) * lineHeight], fontSize, baseline: 'middle', color: textColor })
				)
			],
			{ color }
		);
	}
);

export interface ConnectorParams {
	/** Start: a point, or a box (`{ at, width, height }`) to start at its edge. */
	from: Vec2 | BoxShape;
	/** End: a point, or a box to end at its edge. */
	to: Vec2 | BoxShape;
	/** Text beside the middle of the arrow, e.g. the reason for a step: `'def. of +'`. */
	label?: string;
	/** Side of the arrow the label goes on, as seen on screen. Default `'right'`. Use above/below for horizontal arrows. */
	labelAt?: 'left' | 'right' | 'above' | 'below';
	/** Space between a box edge and the arrow, in world units. Default 0.08. */
	gap?: number;
}

const isBox = (end: Vec2 | BoxShape): end is BoxShape => !Array.isArray(end);
const centre = (end: Vec2 | BoxShape): Vec2 => (isBox(end) ? end.at : end);

/** Where the ray from the box centre towards `target` leaves the box (plus `gap`). */
function exitPoint(b: BoxShape, target: Vec2, gap: number): Vec2 {
	const d = vec.sub(target, b.at);
	const tx = d[0] === 0 ? Infinity : (b.width / 2 + gap) / Math.abs(d[0]);
	const ty = d[1] === 0 ? Infinity : (b.height / 2 + gap) / Math.abs(d[1]);
	return vec.add(b.at, vec.scale(d, Math.min(tx, ty)));
}

const LABEL_GAP = 10;

/**
 * Where the label goes relative to the arrow's midpoint (px, +y up). Left and
 * right labels move away along the arrow's normal, so they stay clear of
 * slanted arrows too; horizontal arrows put them past the arrow's ends.
 */
function labelPlacement(dir: Vec2, side: NonNullable<ConnectorParams['labelAt']>): { offset: Vec2; anchor: 'start' | 'middle' | 'end' } {
	if (side === 'above') return { offset: [0, LABEL_GAP + 2], anchor: 'middle' };
	if (side === 'below') return { offset: [0, -LABEL_GAP - 6], anchor: 'middle' };
	const sign = side === 'left' ? -1 : 1;
	const normal = vec.perp(vec.normalize(dir));
	const n: Vec2 = Math.abs(normal[0]) < 1e-9 ? [sign, 0] : normal[0] * sign > 0 ? normal : vec.neg(normal);
	return { offset: vec.scale(n, LABEL_GAP), anchor: side === 'left' ? 'end' : 'start' };
}

export const connector = defineObject<ConnectorParams>(
	{
		name: 'connector',
		category: 'diagram',
		description:
			'An arrow between two boxes (from edge to edge, aimed centre to centre) or points, with an optional label beside its middle such as the reason for a step. Pair with `box`.',
		usage: `connector({ from: A, to: B, label: 'equate real parts', labelAt: 'left' })
connector({ from: A, to: [3, -1] })`,
		example: (connector) => connector({ from: { at: [0, 1], width: 2, height: 0.6 }, to: { at: [1.5, -1], width: 2, height: 0.6 }, label: 'def. of +' })
	},
	({ from, to, label, labelAt = 'right', gap = 0.08, color = colors.muted }) => {
		const a = centre(from);
		const b = centre(to);
		if (vec.equals(a, b)) throw new Error(`from and to are at the same place (${a.join(', ')}); move one of them`);
		const start = isBox(from) ? exitPoint(from, b, gap) : a;
		const end = isBox(to) ? exitPoint(to, a, gap) : b;
		const place = labelPlacement(vec.sub(end, start), labelAt);
		return group(
			[
				arrow({ from: start, to: end, strokeWidth: 1.5 }),
				label && text({ text: label, at: vec.midpoint(start, end), offset: place.offset, anchor: place.anchor, baseline: 'middle', fontSize: 13 })
			],
			{ color }
		);
	}
);
