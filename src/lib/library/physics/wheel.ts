import { circle, colors, defineObject, dot, group, line, vec, type Vec2 } from '#engine';

export interface WheelParams {
	/** Centre (the centre of mass), world units. */
	center: Vec2;
	radius: number;
	/** How far it has turned, radians, counterclockwise. A wheel rolling to the right turns clockwise: pass a negative angle. */
	angle?: number;
	/**
	 * Where the mass is, as β = I/(MR²) from 0 to 1, drawn as a ring of mass
	 * at radius √β·R (a thin ring of radius r has exactly β = r²/R²): near the
	 * centre for small β, at the rim for a hoop (β = 1). Omit for a plain disc.
	 */
	beta?: number;
	/** Number of spokes, which show the rotation. Default 4. */
	spokes?: number;
}

export const wheel = defineObject<WheelParams>(
	{
		name: 'wheel',
		category: 'physics',
		description:
			'A round rigid body (ball, disc, hoop, wheel) with spokes that show how far it has turned and a dot at its centre of mass. With `beta` (= I/MR²) the mass is drawn as a ring at radius √β·R, so learners see where the mass is. Use for rolling, slipping and spinning problems.',
		usage: `// rolling to the right: angle = −distance / radius
wheel({ center: [x, 0.5], radius: 0.5, angle: -x / 0.5, beta: 0.4, color: colors.blue })`,
		example: (wheel) => wheel({ center: [0, 0], radius: 1, angle: -0.5, beta: 0.4 })
	},
	({ center, radius, angle = 0, beta, spokes = 4, color = colors.blue }) => {
		if (!(radius > 0)) throw new Error(`radius must be > 0, got ${radius}`);
		if (beta !== undefined && !(beta >= 0 && beta <= 1)) throw new Error(`beta must be between 0 and 1 (I = β·M·R²), got ${beta}`);
		const at = (r: number, a: number): Vec2 => vec.add(center, [r * Math.cos(a), r * Math.sin(a)]);
		const ring = beta === undefined ? undefined : Math.sqrt(beta) * radius;
		const masses = 12;
		return group(
			[
				circle({ center, radius, fill: 'currentColor', fillOpacity: beta === undefined ? 0.18 : 0.08, strokeWidth: 2.5 }),
				Array.from({ length: spokes }, (_, i) => line({ from: center, to: at(radius, angle + (i * 2 * Math.PI) / spokes), strokeWidth: 1.5, opacity: 0.6 })),
				// one marked spot on the rim, to follow the rotation
				dot({ at: at(radius, angle + Math.PI / 2), radius: 4.5, color: colors.yellow }),
				ring !== undefined &&
					(ring < radius * 0.12
						? dot({ at: center, radius: 9, opacity: 0.9 })
						: Array.from({ length: masses }, (_, i) => dot({ at: at(ring, angle + (i * 2 * Math.PI) / masses), radius: 4, opacity: 0.9 }))),
				dot({ at: center, radius: 3.5, color: colors.foreground })
			],
			{ color }
		);
	}
);
