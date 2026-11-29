import { describe, expect, it } from 'vitest';
import { group, text } from '../nodes/shapes';
import type { GroupNode, TextNode } from '../nodes/types';
import { typewrite } from './effects';

describe('typewrite', () => {
	it('cuts a string by progress', () => {
		expect(typewrite('Hello', 0)).toBe('');
		expect(typewrite('Hello', 0.4)).toBe('He');
		expect(typewrite('Hello', 1)).toBe('Hello');
		expect(typewrite('Hello', 2)).toBe('Hello');
	});

	it('counts characters, not UTF-16 units', () => {
		expect(typewrite('👋hi', 1 / 3)).toBe('👋');
	});

	it('cuts every text node in a tree', () => {
		const node = typewrite(group([text({ text: 'abcd', at: [0, 0] }), text({ text: 'xy', at: [0, 1] })]), 0.5) as GroupNode;
		expect(node.children.map((c) => (c as TextNode).text)).toEqual(['ab', 'x']);
	});

	it('draws nothing before it starts', () => {
		expect(typewrite(text({ text: 'abc', at: [0, 0] }), 0)).toBeNull();
	});
});
