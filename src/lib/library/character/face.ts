/**
 * Faces: a head outline whose eyes, brows and mouth are driven by an
 * `Expression`, a few numbers rather than a fixed emotion. Presets live in
 * `expressions`; `blendExpressions` moves between any two, so a face can go
 * from happy to sad over a timeline phase.
 */
import { clamp, colors, curve, defineObject, ellipse, group, circle, line, lerp, vec, type Vec2 } from '#engine';

export interface Expression {
	/** Mouth curve: 1 = big smile, 0 = straight, -1 = frown. */
	mouth: number;
	/** Eyebrow tilt: 1 = inner ends raised (worried, sad), 0 = flat, -1 = inner ends lowered (angry). */
	brows: number;
	/** Eye openness: 0 = closed, 1 = open, up to 1.6 = wide open. */
	eyes: number;
}

/** Ready-made expressions. Mix them with `blendExpressions`. */
export const expressions = {
	neutral: { mouth: 0, brows: 0, eyes: 1 },
	happy: { mouth: 0.9, brows: 0, eyes: 1 },
	sad: { mouth: -0.8, brows: 0.8, eyes: 0.7 },
	concerned: { mouth: -0.35, brows: 1, eyes: 1 },
	surprised: { mouth: 0, brows: 0.3, eyes: 1.5 },
	angry: { mouth: -0.6, brows: -1, eyes: 0.8 },
	sleepy: { mouth: 0, brows: 0, eyes: 0.15 }
} as const satisfies Record<string, Expression>;

/** In-between of two expressions: `t = 0` is `a`, `t = 1` is `b`. */
export const blendExpressions = (a: Expression, b: Expression, t: number): Expression => ({
	mouth: lerp(a.mouth, b.mouth, t),
	brows: lerp(a.brows, b.brows, t),
	eyes: lerp(a.eyes, b.eyes, t)
});

export interface FaceParams {
	/** Centre of the head (world units). */
	center: Vec2;
	/** Head radius (world units). Default 1. */
	radius?: number;
	/** What the face shows. Default `expressions.neutral`. */
	expression?: Expression;
	/** Where the face looks, each component in -1…1: `[0, -1]` looks down, `[1, 0]` to the right. The features shift that way. */
	look?: Vec2;
}

export const face = defineObject<FaceParams>(
	{
		name: 'face',
		category: 'character',
		description:
			'A minimal outlined head with eyes, eyebrows and a mouth, driven by an `Expression` ({ mouth, brows, eyes }). Use the `expressions` presets (happy, sad, concerned, ...) or `blendExpressions(a, b, t)` to animate between them; `look` turns the gaze.',
		usage: `face({ center: [0, 1], radius: 1.2, expression: expressions.happy, look: [0.5, -0.8] })
face({ center: [0, 1], expression: blendExpressions(expressions.happy, expressions.sad, ctx.p('mood')) })`,
		example: (face) => face({ center: [0, 0], expression: expressions.happy })
	},
	({ center, radius: r = 1, expression = expressions.neutral, look = [0, 0], color = colors.foreground }) => {
		const { mouth, brows, eyes } = expression;
		const gaze = vec.len(look) > 1 ? vec.normalize(look) : look;
		const at = (x: number, y: number): Vec2 => vec.add(center, [(x + gaze[0] * 0.28) * r, (y + gaze[1] * 0.28) * r]);
		const openness = clamp(eyes, 0, 1.6);

		const eye = (side: -1 | 1) =>
			ellipse({ center: at(side * 0.36, 0.12), rx: 0.075 * r, ry: 0.075 * r * Math.max(openness, 0.08), fill: 'currentColor', stroke: 'none' });
		const brow = (side: -1 | 1) =>
			line({ from: at(side * 0.2, 0.42 + brows * 0.09), to: at(side * 0.52, 0.42 - brows * 0.09) });
		const corner = (side: -1 | 1) => at(side * 0.3, -0.38 + mouth * 0.06);

		return group(
			[
				circle({ center, radius: r }),
				eye(-1),
				eye(1),
				brow(-1),
				brow(1),
				curve({ points: [corner(-1), at(0, -0.38 - mouth * 0.16), corner(1)] })
			],
			{ color }
		);
	}
);
