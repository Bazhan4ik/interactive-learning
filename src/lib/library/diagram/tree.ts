/**
 * Tree diagrams: syntax trees, recursion trees, search trees. `tree` draws
 * nodes as circles (short labels) or rounded boxes (longer ones) joined by
 * edges, root at the top. `treeLayout` returns where each node goes, so a
 * scene can put handles or markers on nodes.
 *
 * Layout: leaves are spaced evenly left to right (longer labels get more
 * room, also on inner nodes) and each parent sits above the middle of its
 * children.
 */
import { colors, defineObject, dot, geometry, group, line, marker, text, type Vec2 } from '#engine';

export interface TreeNode {
	/** Text in the node. Up to 2 characters fit a circle; longer labels get a box. */
	readonly label: string;
	readonly children?: readonly TreeNode[];
	/** Outline of the node and the edge from its parent. Default: the tree's colour. */
	readonly color?: string;
	/** Label colour. Default: the foreground colour. */
	readonly textColor?: string;
	/** Opacity of a tint of `color` inside the node. Default 0. */
	readonly tint?: number;
	/** Outline width in px. Default 1.5. */
	readonly strokeWidth?: number;
	/** Opacity of the node and the edge from its parent (1 = opaque). */
	readonly opacity?: number;
	/** Passed through to `treeLayout`, to find this node (e.g. a path). */
	readonly key?: string;
}

export interface TreeLayoutOptions {
	/** Top middle of the tree (the root's height), world units. */
	at: Vec2;
	/** Horizontal distance between neighbouring leaves, world units. Default 1. */
	dx?: number;
	/** Vertical distance between levels, world units. Default 1. */
	dy?: number;
}

export interface PlacedNode {
	readonly node: TreeNode;
	readonly at: Vec2;
	/** Where the parent is (none for the root). */
	readonly parent?: Vec2;
	readonly depth: number;
	readonly key?: string;
}

/** Room a node's label needs, in units of `dx`. */
const labelWidth = (label: string) => Math.max(1, (label.length + 1) / 3);

export function treeLayout(root: TreeNode, { at, dx = 1, dy = 1 }: TreeLayoutOptions): { nodes: PlacedNode[]; width: number; height: number } {
	const placed: { node: TreeNode; x: number; depth: number; parent?: number }[] = [];
	let cursor = 0;
	let maxDepth = 0;
	function place(node: TreeNode, depth: number): number {
		const index = placed.length;
		placed.push({ node, x: 0, depth });
		maxDepth = Math.max(maxDepth, depth);
		const children = node.children ?? [];
		const start = cursor;
		const w = labelWidth(node.label);
		if (children.length === 0) {
			placed[index].x = cursor + w / 2;
			cursor += w;
		} else {
			const xs = children.map((child) => {
				const childIndex = placed.length;
				const x = place(child, depth + 1);
				placed[childIndex].parent = index;
				return x;
			});
			placed[index].x = (xs[0] + xs[xs.length - 1]) / 2;
			// a wide label over narrow children: centre the subtree in the room the label needs
			if (cursor - start < w) {
				const shift = (w - (cursor - start)) / 2;
				for (let i = index; i < placed.length; i++) placed[i].x += shift;
				cursor = start + w;
			}
		}
		return placed[index].x;
	}
	place(root, 0);
	const toWorld = (x: number, depth: number): Vec2 => [at[0] + (x - cursor / 2) * dx, at[1] - depth * dy];
	const nodes = placed.map(({ node, x, depth, parent }) => ({
		node,
		at: toWorld(x, depth),
		depth,
		...(parent !== undefined && { parent: toWorld(placed[parent].x, placed[parent].depth) }),
		...(node.key !== undefined && { key: node.key })
	}));
	return { nodes, width: cursor * dx, height: maxDepth * dy };
}

export interface TreeParams extends TreeLayoutOptions {
	root: TreeNode;
}

export const tree = defineObject<TreeParams>(
	{
		name: 'tree',
		category: 'diagram',
		description:
			'A tree diagram (root at the top): nodes with short labels, joined by edges. Colour, tint or fade single nodes to highlight them. Use for syntax trees, recursion trees, search trees. `treeLayout` gives node positions for handles and markers.',
		usage: `tree({ at: [0, 3], dx: 1.2, dy: 1.1, root: { label: '+', children: [{ label: '2' }, { label: '×', color: colors.yellow, children: [{ label: '3' }, { label: 'x' }] }] } })`,
		example: (tree) =>
			tree({
				at: [0, 1.5],
				root: { label: '@', children: [{ label: 'λx', color: colors.blue, children: [{ label: 'x', color: colors.blue }] }, { label: 'y' }] }
			})
	},
	({ root, at, dx = 1, dy = 1, fontSize = 16, color = colors.muted }) => {
		if (!(dx > 0 && dy > 0)) throw new Error(`dx and dy must be > 0, got ${dx} and ${dy}`);
		const { nodes } = treeLayout(root, { at, dx, dy });
		const radius = fontSize * 0.85;
		const shape = (label: string) =>
			label.length <= 2 ? geometry.circlePath([0, 0], radius) : geometry.rectPath([0, 0], label.length * fontSize * 0.62 + 14, radius * 2, radius * 0.6);
		return group(
			[
				nodes.map(
					({ node, at: p, parent }) =>
						parent && line({ from: parent, to: p, color: node.color ?? color, strokeWidth: 1.5, opacity: node.opacity })
				),
				nodes.map(({ node, at: p }) =>
					group(
						[
							// opaque backing so edges stop at the outline
							marker({ at: p, path: shape(node.label), fill: colors.background, stroke: 'none' }),
							marker({
								at: p,
								path: shape(node.label),
								color: node.color ?? color,
								fill: 'currentColor',
								fillOpacity: node.tint ?? 0,
								strokeWidth: node.strokeWidth ?? 1.5
							}),
							node.label === ''
								? dot({ at: p, radius: 3, color: node.color ?? color })
								: text({ text: node.label, at: p, baseline: 'middle', fontFamily: 'mono', fontSize, color: node.textColor ?? colors.foreground })
						],
						{ opacity: node.opacity }
					)
				)
			],
			{ color }
		);
	}
);
