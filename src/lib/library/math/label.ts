import { colors, defineObject, group, text, type FontFamily, type TextAnchor, type TextBaseline, type Vec2 } from '#engine';

export interface LabelParams {
	/**
	 * Text with subscripts and superscripts: `v_f`, `I_{CM}`, `MR^2`,
	 * `t_c = 1.02 s`. A `_` or `^` applies to the next character, or to a
	 * `{…}` group.
	 */
	text: string;
	at: Vec2;
	anchor?: TextAnchor;
	/** Extra offset in px (+y up). */
	offset?: Vec2;
}

type Run = { text: string; shift: 'none' | 'sub' | 'sup' };

const SUPERSCRIPTS: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', n: 'ⁿ' };

/** The text in Unicode superscript characters, if they all exist. */
const superscript = (s: string) => ([...s].every((c) => c in SUPERSCRIPTS) ? [...s].map((c) => SUPERSCRIPTS[c]).join('') : undefined);

function runs(src: string): Run[] {
	const out: Run[] = [];
	let i = 0;
	let plain = '';
	while (i < src.length) {
		const c = src[i];
		if ((c === '_' || c === '^') && i + 1 < src.length) {
			const close = src[i + 1] === '{' ? src.indexOf('}', i + 2) : -1;
			const body = src[i + 1] === '{' ? src.slice(i + 2, close < 0 ? undefined : close) : [...src.slice(i + 1)][0];
			const unicode = c === '^' ? superscript(body) : undefined;
			if (unicode !== undefined) plain += unicode; // ² and friends need no layout
			else {
				if (plain) out.push({ text: plain, shift: 'none' });
				plain = '';
				out.push({ text: body, shift: c === '_' ? 'sub' : 'sup' });
			}
			i = src[i + 1] === '{' ? (close < 0 ? src.length : close + 1) : i + 1 + body.length;
		} else {
			plain += c;
			i++;
		}
	}
	if (plain) out.push({ text: plain, shift: 'none' });
	return out;
}

/** Rough advance width of a character, in em (text is not measured). */
function charWidth(c: string, family: FontFamily): number {
	if (family === 'mono') return 0.6;
	if (/[iljtfr.,:;'|!I ·]/.test(c)) return 0.3;
	if (/[mwMW]/.test(c)) return 0.85;
	if (/[A-Z]/.test(c)) return 0.68;
	return family === 'serif' ? 0.5 : 0.56;
}

/** Estimated width in px of one line of `text` (text is not measured, so this is approximate). */
export const estimateTextWidth = (text: string, fontSize: number, family: FontFamily = 'sans'): number =>
	[...text].reduce((w, c) => w + charWidth(c, family) * fontSize, 0);

const SMALL = 0.7;

export const label = defineObject<LabelParams>(
	{
		name: 'label',
		category: 'math',
		description:
			'A text label with real subscripts and superscripts (`v_f`, `I_{CM}`, `MR^2`), for symbols that Unicode has no subscript for. Text is not measured: widths are estimated, so keep labels short.',
		usage: `label({ text: 't_c = 1.02 s', at: [3, 2], anchor: 'start', color: colors.green })
label({ text: 'v_i', at: tip, offset: [10, 10], fontFamily: 'serif', fontStyle: 'italic' })`,
		example: (label) => label({ text: 'I_{CM} = βMR^2', at: [0, 0] })
	},
	({ text: src, at, anchor = 'middle', offset = [0, 0], fontSize = 18, fontFamily = 'sans', baseline = 'alphabetic', color = colors.foreground }) => {
		const parts = runs(src).map((r) => {
			const size = r.shift === 'none' ? fontSize : fontSize * SMALL;
			const width = estimateTextWidth(r.text, size, fontFamily);
			return { ...r, size, width };
		});
		const total = parts.reduce((w, p) => w + p.width, 0);
		let x = offset[0] - (anchor === 'middle' ? total / 2 : anchor === 'end' ? total : 0);
		const lift = (shift: Run['shift']) => (shift === 'sub' ? -0.25 * fontSize : shift === 'sup' ? 0.4 * fontSize : 0);
		return group(
			parts.map((p) => {
				const node = text({
					// SVG drops leading and trailing spaces; these runs are placed side by side
					text: p.text.replace(/ /g, '\u00a0'),
					at,
					offset: [x, offset[1] + lift(p.shift)],
					anchor: 'start',
					baseline: baseline as TextBaseline,
					fontSize: p.size,
					fontFamily
				});
				x += p.width;
				return node;
			}),
			{ color }
		);
	}
);
