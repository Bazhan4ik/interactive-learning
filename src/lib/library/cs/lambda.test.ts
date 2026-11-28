import { describe, expect, it } from 'vitest';
import { lambda, lambdaText, type Term } from './lambda';

const { parse, print, reduce } = lambda;
const normalForm = (src: string, strategy: 'normal' | 'applicative' = 'normal') => print(reduce(parse(src), { strategy }).result);

describe('lambda.parse / print', () => {
	it('applies left to right and runs a λ body to the end', () => {
		expect(parse('f a b')).toEqual(parse('(f a) b'));
		expect(parse('λx.x y')).toEqual(parse('λx.(x y)'));
		expect(parse('λx y.x')).toEqual(parse('λx.λy.x'));
		expect(parse('\\x.x')).toEqual(parse('λx.x'));
	});

	it('prints with only the parentheses that are needed', () => {
		for (const src of ['(λx.x) ((λy.y) z)', 'f a b', 'f (a b)', 'λf.λx.f (f x)', '(λx.x x) (λx.x x)', 'f (λx.x) y']) {
			expect(print(parse(src))).toBe(src);
		}
	});

	it('explains parse errors with the position', () => {
		expect(() => parse('(λx.x')).toThrow(/expected "\)" at position 5/);
		expect(() => parse('λ.x')).toThrow(/parameter name after λ/);
		expect(() => parse('x )')).toThrow(/unexpected "\)"/);
	});

	it('records where each subterm is printed', () => {
		const printed = lambda.layout(parse('(λx.x) ((λy.y) z)'));
		const [s, e] = printed.ranges.get('arg')!;
		expect(printed.text.slice(s, e)).toBe('(λy.y) z');
	});

	it('folds named terms back into names', () => {
		expect(print(lambda.prelude.true, lambda.prelude)).toBe('true');
		expect(print(parse('λc.c (λt.λf.t)'), lambda.prelude)).toBe('first');
	});

	it('translates to Racket, optionally uncurried', () => {
		expect(lambda.toRacket(parse('λf.λx.f (f x)'))).toBe('(λ (f) (λ (x) (f (f x))))');
		expect(lambda.toRacket(parse('λx.λy.f x y'), { uncurry: true })).toBe('(λ (x y) (f x y))');
	});
});

describe('substitution', () => {
	it('is α-equivalence aware', () => {
		expect(lambda.alphaEq(parse('λx.x'), parse('λy.y'))).toBe(true);
		expect(lambda.alphaEq(parse('λx.λy.x'), parse('λy.λx.y'))).toBe(true);
		expect(lambda.alphaEq(parse('λx.x y'), parse('λy.y x'))).toBe(false);
	});

	it('does not capture free variables', () => {
		const result = lambda.subst(parse('λy.x'), 'x', parse('y'));
		expect(lambda.alphaEq(result, parse('λz.y'))).toBe(true);
		expect(print(result)).toBe("λy'.y");
	});

	it('takes an explicit α-step before a β-step that would capture', () => {
		const r = reduce(parse('(λx.λy.x) y'));
		expect(r.steps.map((s) => s.kind)).toEqual(['α', 'β']);
		expect(print(r.steps[0].after)).toBe("(λx.λy'.x) y");
		expect(print(r.result)).toBe("λy'.y");
	});

	it('reports where the copies of the argument land', () => {
		const s = lambda.step(parse('(λx.x y x) z'))!;
		expect(print(s.after)).toBe('z y z');
		expect(s.copies.map((p) => print(lambda.at(s.after, p)))).toEqual(['z', 'z']);
	});
});

describe('reduction strategies', () => {
	it('normal order reduces the outermost redex first, applicative the innermost', () => {
		const t = parse('(λx.x) ((λy.y) z)');
		expect(lambda.nextRedex(t, 'normal')).toEqual([]);
		expect(lambda.nextRedex(t, 'applicative')).toEqual(['arg']);
		expect(normalForm('(λx.x) ((λy.y) z)', 'normal')).toBe('z');
		expect(normalForm('(λx.x) ((λy.y) z)', 'applicative')).toBe('z');
	});

	it('applicative order picks the leftmost of the innermost redexes', () => {
		const t = parse('(λx.λy.x) ((λz.z) a) ((λw.w w) b)');
		expect(lambda.nextRedex(t, 'normal')).toEqual(['fn']);
		expect(lambda.nextRedex(t, 'applicative')).toEqual(['fn', 'arg']);
	});

	it('normal order copies unevaluated arguments; applicative evaluates them once', () => {
		const t = parse('(λx.x x x) ((λy.y) z)');
		expect(lambda.betaSteps(reduce(t, { strategy: 'normal' }))).toBe(4);
		expect(lambda.betaSteps(reduce(t, { strategy: 'applicative' }))).toBe(2);
	});

	it('detects Ω looping, which only applicative order gets stuck in here', () => {
		const t = parse('(λx.y) ((λx.x x) (λx.x x))');
		expect(reduce(t, { strategy: 'normal' })).toMatchObject({ status: 'normal form' });
		expect(reduce(t, { strategy: 'applicative' })).toMatchObject({ status: 'loops' });
		expect(reduce(t, { strategy: 'applicative', maxSteps: 3, detectLoops: false })).toMatchObject({ status: 'limit' });
	});
});

describe('the prelude', () => {
	const run = (src: string) => print(reduce(lambda.expand(parse(src), lambda.prelude)).result, lambda.prelude);

	it('chooses with booleans', () => {
		expect(run('if true y n')).toBe('y');
		expect(run('if false y n')).toBe('n');
		expect(run('not true')).toBe('false');
	});

	it('has the truth tables of and / or', () => {
		for (const [a, b] of [['true', 'true'], ['true', 'false'], ['false', 'true'], ['false', 'false']]) {
			expect(run(`and ${a} ${b}`)).toBe(a === 'true' && b === 'true' ? 'true' : 'false');
			expect(run(`or ${a} ${b}`)).toBe(a === 'true' || b === 'true' ? 'true' : 'false');
		}
	});

	it('builds and takes apart lists', () => {
		expect(run('first (cons a b)')).toBe('a');
		expect(run('rest (cons a b)')).toBe('b');
		expect(run('first (rest (cons a (cons b empty)))')).toBe('b');
		expect(run('empty? empty')).toBe('true');
		expect(run('empty? (cons a b)')).toBe('false');
	});

	it('refuses recursive definitions', () => {
		expect(() => lambda.expand(parse('f'), { f: parse('λn.f n') })).toThrow(/refers to itself/);
	});
});

describe('lambda.fromRacket', () => {
	const same = (racket: string, λ: string) => expect(lambda.alphaEq(lambda.fromRacket(racket), parse(λ))).toBe(true);

	it('follows the translation table', () => {
		same("'x", 'x');
		same('(f a)', 'f a');
		same('(λ (x) x)', 'λx.x');
		same('(lambda (x y) (y x))', 'λx.λy.y x');
		same('(f a b c)', 'f a b c');
		same("(if (empty? c) 'y 'n)", 'empty? c y n');
		same('(cond [a x] [b y] [else z])', 'a x (b y z)');
		same("(let ([x 'a] [y 'b]) (cons x y))", '(λx.λy.cons x y) a b');
	});

	it('turns defines into redexes around the rest of the program', () => {
		same('(define id (λ (x) x)) (id id)', '(λid.id id) (λx.x)');
		same('(define (k x y) x) (k a b)', '(λk.k a b) (λx.λy.x)');
	});

	it('runs translated programs', () => {
		const t = lambda.expand(lambda.fromRacket("(define L (cons 'a (cons 'b empty))) (if (empty? (rest L)) 'y 'n)"), lambda.prelude);
		expect(print(reduce(t).result)).toBe('n');
	});

	it('explains what is wrong', () => {
		expect(() => lambda.fromRacket('(f)')).toThrow(/no arguments/);
		expect(() => lambda.fromRacket('(define x 1)')).toThrow(/must end with an expression/);
		expect(() => lambda.fromRacket('(f a')).toThrow(/missing "\)"/);
	});
});

describe('lambda.at / replaceAt', () => {
	it('round-trips a subterm', () => {
		const t = parse('(λx.x y) z');
		const sub: Term = lambda.at(t, ['fn', 'body', 'arg']);
		expect(print(sub)).toBe('y');
		expect(print(lambda.replaceAt(t, ['fn', 'body', 'arg'], parse('w')))).toBe('(λx.x w) z');
	});
});

describe('lambdaText', () => {
	it('marks a subterm printed by name when a path points inside it', () => {
		const names = { Ω: parse('(λx.x x) (λx.x x)') };
		const t = lambda.expand(parse('(λx.y) Ω'), names);
		expect(() => lambdaText({ term: t, at: [0, 0], names, redex: ['arg'], marks: [['arg', 'arg']] })).not.toThrow();
	});
});
