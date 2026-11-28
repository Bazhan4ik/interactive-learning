/**
 * A reduction as a column of terms, one line per step, each labelled with
 * its rule (β or α). Every line boxes the redex reduced next. The most
 * recent step is emphasised: its argument is underlined, and so are the
 * places the copies landed on the next line.
 */
import { colors, defineObject, group, text, type Child, type Vec2 } from '#engine';
import { lambda, lambdaText, type Names, type Reduction, type TermPath } from './lambda';

export interface LambdaTraceParams {
	/** From `lambda.reduce(term, { strategy })`. */
	reduction: Reduction;
	/** Left end of the first line (world units). Rule labels go 10px to the left of it. */
	at: Vec2;
	/** Show the start and the first `upTo` steps (e.g. from a step slider). Default: all. */
	upTo?: number;
	/** Show only the latest this many lines (earlier ones become ⋮). */
	maxLines?: number;
	names?: Names;
	/** Distance between lines in px. Default 1.9 × fontSize. */
	lineHeight?: number;
	/** After the last step: "normal form", "repeats forever" or "…". Default true. */
	showStatus?: boolean;
}

const STATUS = { 'normal form': '✓ normal form', loops: '↻ repeats forever', limit: '…' } as const;

export const lambdaTrace = defineObject<LambdaTraceParams>(
	{
		name: 'lambdaTrace',
		category: 'cs',
		description:
			'A λ-calculus reduction (from `lambda.reduce`) as a column of lines labelled β/α, the next redex boxed in each line, the latest step’s argument and its copies underlined. Pair with a step slider (`upTo`) to walk through it.',
		usage: `// state: { step: 0 }
const r = lambda.reduce(lambda.parse('(λx.x x) (λy.y)'), { strategy: 'normal' });
lambdaTrace({ reduction: r, at: [-7, 3], upTo: state.step })
slider({ bind: 'step', value: state.step, min: 0, max: r.steps.length, step: 1, from: [-6, -3.5], to: [-2, -3.5], label: 'step', decimals: 0 })`,
		example: (lambdaTrace) => lambdaTrace({ reduction: lambda.reduce(lambda.parse('(λx.x x) (λy.y)')), at: [-2, 1.2] })
	},
	({ reduction, at, upTo, maxLines = Infinity, names, lineHeight, showStatus = true, fontSize = 17 }) => {
		const { steps, start, status } = reduction;
		const shown = Math.max(0, Math.min(steps.length, Math.round(upTo ?? steps.length)));
		const gap = lineHeight ?? fontSize * 1.9;
		const terms = [start, ...steps.slice(0, shown).map((s) => s.after)];
		const first = Math.max(0, terms.length - maxLines);

		const lines: Child[] = terms.slice(first).map((term, row) => {
			const i = first + row;
			const y = -row * gap;
			const next = steps[i];
			const prev = steps[i - 1];
			const latest = i === shown; // the newest line
			const beforeLatest = i === shown - 1;
			const marks: TermPath[] = [];
			let markColor: string = colors.pink;
			if (beforeLatest && next?.kind === 'β') marks.push([...next.redex, 'arg']);
			if (latest && prev?.kind === 'β') marks.push(...prev.copies);
			if (latest && prev?.kind === 'α' && prev.renamed) {
				marks.push(prev.renamed);
				markColor = colors.green;
			}
			const box = next?.kind === 'α' ? next.renamed : next?.redex;
			return group(
				[
					prev && text({ text: prev.kind, at, offset: [-10, y], anchor: 'end', baseline: 'middle', fontSize: fontSize - 3, color: colors.muted }),
					lambdaText({
						term,
						at,
						offset: [0, y],
						names,
						fontSize,
						marks,
						markColor,
						...(box && { redex: box }),
						...(next?.kind === 'α' && { redexColor: colors.green })
					})
				],
				{ opacity: latest || beforeLatest ? 1 : 0.6 }
			);
		});

		const rows = terms.length - first;
		return group([
			first > 0 && text({ text: '⋮', at, offset: [0, gap * 0.6], anchor: 'start', baseline: 'middle', fontSize, color: colors.muted }),
			lines,
			showStatus &&
				shown === steps.length &&
				text({ text: STATUS[status], at, offset: [0, -rows * gap], anchor: 'start', baseline: 'middle', fontSize: fontSize - 3, color: status === 'normal form' ? colors.green : colors.muted })
		]);
	}
);
