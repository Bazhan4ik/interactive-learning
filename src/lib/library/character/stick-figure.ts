/**
 * A stick figure: outlines only, head drawn by `face`. Limbs are posed by
 * saying where the hands and feet are; elbows and knees bend outwards on
 * their own (two-bone inverse kinematics), so a pose is a few points.
 *
 * Framing is the scene's job: for a close-up ("only the face and a bit of
 * the body") draw a tall figure whose feet are far below the visible region.
 */
import { colors, defineObject, group, line, polyline, vec, type Vec2 } from '#engine';
import { expressions, face, type Expression } from './face';

export interface StickFigureParams {
	/** Ground point between the feet (world units). */
	at: Vec2;
	/** From the feet to the top of the head (world units). Default 4. */
	height?: number;
	/** Facial expression, see `expressions`. Default `expressions.neutral`. */
	expression?: Expression;
	/** Gaze direction, each component in -1…1 (see `face`). */
	look?: Vec2;
	/**
	 * Where the hand on the left of the screen is (world units). Default:
	 * hanging by the side. A hand can reach about `0.34 × height` from the
	 * shoulder (see `stickFigureJoints`); further targets stretch the arm towards them.
	 */
	leftHand?: Vec2;
	/** Where the hand on the right of the screen is (world units). */
	rightHand?: Vec2;
	/** Where the foot on the left of the screen is (world units). Default: standing. */
	leftFoot?: Vec2;
	/** Where the foot on the right of the screen is (world units). */
	rightFoot?: Vec2;
}

/** Key points of a stick figure of `height` standing at `at`, e.g. to put a phone in its hand or a symbol above its head. */
export function stickFigureJoints({ at, height = 4 }: { at: Vec2; height?: number }) {
	const r = 0.12 * height;
	const up = (y: number): Vec2 => vec.add(at, [0, y]);
	return {
		/** Centre and radius of the head. */
		head: up(height - r),
		headRadius: r,
		neck: up(height - 2 * r),
		shoulder: up(height - 2 * r - 0.06 * height),
		hip: up(0.45 * height),
		/** Length of each arm and leg bone. */
		armBone: 0.17 * height,
		legBone: 0.24 * height
	};
}

/**
 * Middle joint of a limb from `root` towards `target`: elbows bend downwards,
 * knees away from the body (`side` -1 = left, 1 = right). Returns [joint, end].
 */
function bend(root: Vec2, target: Vec2, bone: number, side: -1 | 1, kind: 'arm' | 'leg'): [Vec2, Vec2] {
	const toTarget = vec.sub(target, root);
	const d = Math.min(Math.max(vec.len(toTarget), 1e-6), 2 * bone * 0.9999);
	const dir = vec.len(toTarget) > 1e-9 ? vec.normalize(toTarget) : ([0, -1] as Vec2);
	const end = vec.add(root, vec.scale(dir, d));
	const alpha = Math.acos(d / (2 * bone));
	const options = [alpha, -alpha].map((a) => vec.add(root, vec.scale(vec.rotate(dir, a), bone)));
	const [a, b] = options;
	const lower = Math.abs(a[1] - b[1]) > 1e-6 * bone ? a[1] < b[1] : side * (a[0] - b[0]) >= 0;
	const joint = kind === 'arm' ? (lower ? a : b) : side * (a[0] - b[0]) >= 0 ? a : b;
	return [joint, end];
}

export const stickFigure = defineObject<StickFigureParams>(
	{
		name: 'stickFigure',
		category: 'character',
		description:
			'An outlined stick figure with a `face`. Pose it by placing hands and feet (elbows bend down, knees outwards); set `expression` and `look` for the face. For a close-up, draw it tall with the feet below the visible region.',
		usage: `stickFigure({ at: [0, -3], height: 5, expression: expressions.happy, rightHand: [1.2, -0.2] })
// close-up of head and shoulders in the default view
stickFigure({ at: [0, -11], height: 13, look: [0.4, -0.8], rightHand: [2, -3] })`,
		example: (stickFigure) => stickFigure({ at: [0, -2], height: 4, expression: expressions.happy, rightHand: [1.1, 0.6] })
	},
	({ at, height = 4, expression = expressions.neutral, look, leftHand, rightHand, leftFoot, rightFoot, color = colors.foreground }) => {
		if (!(height > 0)) throw new Error(`height must be > 0, got ${height}`);
		const j = stickFigureJoints({ at, height });
		const limb = (root: Vec2, target: Vec2, bone: number, side: -1 | 1, kind: 'arm' | 'leg') => {
			const [joint, end] = bend(root, target, bone, side, kind);
			return polyline({ points: [root, joint, end] });
		};
		const hand = (side: -1 | 1) => vec.add(j.shoulder, [side * 0.12 * height, -0.31 * height]);
		const foot = (side: -1 | 1) => vec.add(at, [side * 0.14 * height, 0]);

		return group(
			[
				face({ center: j.head, radius: j.headRadius, expression, look }),
				line({ from: j.neck, to: j.hip }),
				limb(j.shoulder, leftHand ?? hand(-1), j.armBone, -1, 'arm'),
				limb(j.shoulder, rightHand ?? hand(1), j.armBone, 1, 'arm'),
				limb(j.hip, leftFoot ?? foot(-1), j.legBone, -1, 'leg'),
				limb(j.hip, rightFoot ?? foot(1), j.legBone, 1, 'leg')
			],
			{ color }
		);
	}
);
