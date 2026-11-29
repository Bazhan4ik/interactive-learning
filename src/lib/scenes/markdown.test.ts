import { describe, expect, it } from 'vitest';
import { findMathErrors, renderMarkdown, renderMarkdownInline } from './markdown';

describe('renderMarkdown', () => {
	it('renders markdown', () => {
		expect(renderMarkdown('**v** = (3, 2)')).toBe('<p><strong>v</strong> = (3, 2)</p>\n');
	});

	it('escapes raw HTML instead of rendering it', () => {
		const html = renderMarkdown('hi <script>alert(1)</script> <img src=x onerror=alert(1)>');
		expect(html).not.toContain('<script');
		expect(html).not.toContain('<img');
		expect(html).toContain('&lt;script&gt;');
	});

	it('only links to safe URLs', () => {
		expect(renderMarkdown('[ok](https://example.com)')).toContain('<a href="https://example.com"');
		expect(renderMarkdown('[bad](javascript:alert(1))')).not.toContain('<a');
		expect(renderMarkdown('[bad](//evil.example)')).not.toContain('<a');
	});

	it('renders images as alt text', () => {
		expect(renderMarkdown('![a diagram](https://example.com/x.png)')).not.toContain('<img');
	});
});

describe('LaTeX', () => {
	it('renders inline math with KaTeX', () => {
		const html = renderMarkdown(String.raw`the vector $\mathbf{v} = (3, 2)$ here`);
		expect(html).toContain('class="katex"');
		expect(html).not.toContain('class="katex-display"');
		expect(html).not.toContain('$');
	});

	it('renders display math blocks, even right after a paragraph line', () => {
		const html = renderMarkdown(String.raw`By Pythagoras:
$$
|\mathbf{v}| = \sqrt{x^2 + y^2}
$$
done`);
		expect(html).toContain('class="math-display"');
		expect(html).toContain('katex-display');
		expect(html).toContain('<p>done</p>');
	});

	it('keeps markdown syntax inside math literal', () => {
		// underscores and asterisks must not become emphasis
		expect(renderMarkdown('$a_x b_y * c_z$')).not.toContain('<em>');
	});

	it('leaves prices and escaped dollars alone', () => {
		expect(renderMarkdown('costs $5 and $6 today')).not.toContain('katex');
		expect(renderMarkdown('a \\$ sign')).toBe('<p>a $ sign</p>\n');
	});

	it('keeps trailing punctuation on the same line as the formula', () => {
		expect(renderMarkdown(String.raw`arrow on top, $\vec{v}$. Next`)).toMatch(/<span class="math-nowrap">.*<\/span>\.<\/span> Next/s);
	});

	it('renders math in inline contexts (answer options)', () => {
		expect(renderMarkdownInline(String.raw`$\tfrac{5}{2}$`)).toContain('class="katex"');
	});

	it('never executes LaTeX tricks', () => {
		expect(renderMarkdown(String.raw`$\href{javascript:alert(1)}{x}$`)).not.toContain('href="javascript');
	});

	it('reports LaTeX errors instead of throwing', () => {
		expect(() => renderMarkdown(String.raw`$\frac{1}$`)).not.toThrow();
		expect(findMathErrors(String.raw`fine $x^2$, broken $\frac{1}$`)).toHaveLength(1);
		expect(findMathErrors('- list with $\\badcommand$')).toHaveLength(1);
		expect(findMathErrors(String.raw`all good $\sqrt{2}$`)).toEqual([]);
	});
});
