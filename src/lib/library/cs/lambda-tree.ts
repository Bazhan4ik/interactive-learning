/**
 * A λ-term as its syntax tree: `λx` nodes have one child (the body), `@`
 * (application) nodes have two (function on the left, argument on the
 * right), variables are leaves. Colours match `lambdaText`: each λ and the
 * variables it binds share a colour, free variables are plain.
 */
import { colors, defineObject, type Vec2 } from '#engine';
import { tree, treeLayout, type PlacedNode, type TreeNode } from '../diagram/tree';
import { binderColors, lambda, type Names, type Term, type TermPath } from './lambda';

export interface LambdaTreeParams {
	/** The term, or λ source (`'(λx.x) y'`). */
	term: Term | string;
	/** Top middle of the tree (world units). */
	at: Vec2;
	/** Draw subterms equal to these as one leaf with the name (e.g. `lambda.prelude`). */
	names?: Names;
	/** Highlight this redex: its `@` and `λ` nodes in `redexColor`, its argument in `markColor`. */
	redex?: TermPath;
	/** Also colour the redex's argument in `markColor`. Default true. */
	markArgument?: boolean;
	/** Highlight these subtrees in `markColor`, e.g. where copies of the argument landed. */
	marks?: readonly TermPath[];
	redexColor?: string;
	markColor?: string;
	/** Horizontal distance between neighbouring leaves (world units). Default 0.9. */
	dx?: number;
	/** Vertical distance between levels (world units). Default 0.85. */
	dy?: number;
	colorBinders?: boolean;
}

interface Highlight {
	redex?: string;
	marked: string[];
	redexColor: string;
	markColor: string;
}

const isUnder = (path: string, prefix: string) => prefix === '' || path === prefix || path.startsWith(prefix + '/');

/** The tree for a term, with paths as keys. */
function toTreeNode(t: Term, names: Names | undefined, palette: Map<string, string>, hl: Highlight): TreeNode {
	function go(t: Term, path: TermPath, scope: ReadonlyMap<string, string>): TreeNode {
		const k = lambda.pathKey(path);
		const named = names && Object.keys(names).find((n) => lambda.alphaEq(t, names[n]));
		// a named leaf stands for its whole subtree, so it is marked if anything inside it is
		const covers = (p: string) => isUnder(k, p) || (named !== undefined && isUnder(p, k));
		const style = {
			key: k,
			...(hl.marked.some(covers) && { color: hl.markColor, tint: 0.14 }),
			...((k === hl.redex || (named !== undefined && hl.redex !== undefined && isUnder(hl.redex, k))) && { color: hl.redexColor, tint: 0.2, strokeWidth: 2.5 })
		};
		if (named) return { label: named, ...style };
		if (t.kind === 'var') {
			const binder = scope.get(t.name);
			const c = binder !== undefined ? palette.get(binder) : undefined;
			return { label: t.name, ...(c && { textColor: c }), ...style };
		}
		if (t.kind === 'lam') {
			const c = palette.get(k);
			const inRedex = hl.redex !== undefined && k === `${hl.redex ? hl.redex + '/' : ''}fn`;
			return {
				label: `λ${t.param}`,
				...(c && { textColor: c }),
				...style,
				...(inRedex && { color: hl.redexColor, tint: 0.2, strokeWidth: 2.5 }),
				children: [go(t.body, [...path, 'body'], new Map(scope).set(t.param, k))]
			};
		}
		return { label: '@', textColor: colors.muted, ...style, children: [go(t.fn, [...path, 'fn'], scope), go(t.arg, [...path, 'arg'], scope)] };
	}
	return go(t, [], new Map());
}

function build(params: LambdaTreeParams): TreeNode {
	const { term, names, redex, markArgument = true, marks = [], redexColor = colors.yellow, markColor = colors.pink, colorBinders = true } = params;
	const t = typeof term === 'string' ? lambda.parse(term) : term;
	const palette = colorBinders ? binderColors(lambda.layout(t, names)) : new Map<string, string>();
	const redexKey = redex && lambda.pathKey(redex);
	if (redex) {
		const r = lambda.at(t, redex);
		if (r.kind !== 'app' || r.fn.kind !== 'lam') throw new Error(`redex: the subterm at "${redexKey}" is not a redex (λx.e1) e2`);
	}
	return toTreeNode(t, names, palette, {
		...(redexKey !== undefined && { redex: redexKey }),
		marked: [...(redex && markArgument ? [lambda.pathKey([...redex, 'arg'])] : []), ...marks.map(lambda.pathKey)],
		redexColor,
		markColor
	});
}

/** Where each node of `lambdaTree` goes; `key` is the node's path (`lambda.pathKey`). */
export function lambdaTreeLayout(params: Pick<LambdaTreeParams, 'term' | 'at' | 'names' | 'dx' | 'dy'>): PlacedNode[] {
	const { at, dx = 0.9, dy = 0.85 } = params;
	return treeLayout(build(params), { at, dx, dy }).nodes;
}

export const lambdaTree = defineObject<LambdaTreeParams>(
	{
		name: 'lambdaTree',
		category: 'cs',
		description:
			'A λ-calculus term as a syntax tree: λx nodes (one child: the body), @ application nodes (function left, argument right), variable leaves; binders and their variables share a colour. Highlight a redex (its argument in pink) and mark subtrees, e.g. to show a β-step. `lambdaTreeLayout` gives node positions.',
		usage: `const t = lambda.parse('(λx.x x) (λy.y)');
lambdaTree({ term: t, at: [3, 2.5], redex: [] })                       // before the β-step
lambdaTree({ term: lambda.step(t)!.after, at: [3, 2.5], marks: lambda.step(t)!.copies })`,
		example: (lambdaTree) => lambdaTree({ term: '(λx.x x) (λy.y)', at: [0, 1.5], redex: [] })
	},
	(params) => {
		const { at, dx = 0.9, dy = 0.85, fontSize = 16 } = params;
		return tree({ root: build(params), at, dx, dy, fontSize });
	}
);
