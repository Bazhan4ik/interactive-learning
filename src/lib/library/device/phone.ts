/**
 * A smartphone outline. What is on the screen is drawn separately (e.g.
 * `chatScreen`), placed with `phoneScreen`, which gives the screen's area:
 *
 *   const P = { center: [0, 0], height: 8.4 } as const;
 *   [phone(P), chatScreen({ ...phoneScreen(P), contact: 'Sam', messages })]
 */
import { colors, defineObject, group, line, rect, vec, type Vec2 } from '#engine';

export interface PhoneParams {
	/** Centre of the phone (world units). */
	center: Vec2;
	/** Height of the phone (world units); it is half as wide. Default 2. */
	height?: number;
}

/** The screen area of a phone with these params: `{ center, width, height }` in world units. */
export function phoneScreen({ center, height = 2 }: PhoneParams): { center: Vec2; width: number; height: number } {
	return { center: vec.add(center, [0, -0.005 * height]), width: 0.44 * height, height: 0.85 * height };
}

export const phone = defineObject<PhoneParams>(
	{
		name: 'phone',
		category: 'device',
		description:
			'A smartphone outline (rounded body, speaker, screen edge). Small in a hand, or large for a close-up of its screen; put screen content in `phoneScreen(params)`.',
		usage: `phone({ center: [1.5, -2], height: 1.2 })
const P = { center: [0, 0], height: 8.4 } as const;
[phone(P), chatScreen({ ...phoneScreen(P), contact: 'Sam', messages: [] })]`,
		example: (phone) => phone({ center: [0, 0], height: 2 })
	},
	({ center, height = 2, color = colors.foreground }) => {
		if (!(height > 0)) throw new Error(`height must be > 0, got ${height}`);
		const screen = phoneScreen({ center, height });
		const top = center[1] + height / 2;
		return group(
			[
				rect({ center, width: height / 2, height, cornerRadius: 0.07 * height }),
				rect({ ...screen, cornerRadius: 0.03 * height, strokeOpacity: 0.35, strokeWidth: 1.5 }),
				line({ from: [center[0] - 0.05 * height, top - 0.04 * height], to: [center[0] + 0.05 * height, top - 0.04 * height] })
			],
			{ color }
		);
	}
);
