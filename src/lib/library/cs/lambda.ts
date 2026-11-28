/**
 * λ-calculus: terms as plain data, parsing and printing, capture-avoiding
 * substitution, reduction strategies and a translator from a small Racket
 * subset. The helpers live in the `lambda` object; `lambdaText` draws a term
 * as text with a redex marked (`lambdaTrace` and `lambdaTree` build on it).
 *
 *   const t = lambda.parse('(λx.x x) (λy.y)');
 *   const r = lambda.reduce(t, { strategy: 'normal' });
 *   lambda.print(r.result); // 'λy.y'
 *
 * Printing can fold known terms back into names, so traces stay readable:
 * with `names: lambda.prelude`, `λt.λf.t` prints as `true`.
 */
import { colors, defineObject, geometry, group, marker, text, type Child, type Vec2 } from '#engine';

export type Term =
	| { readonly kind: 'var'; readonly name: string }
	| { readonly kind: 'lam'; readonly param: string; readonly body: Term }
	| { readonly kind: 'app'; readonly fn: Term; readonly arg: Term };

/** Where a subterm is: the steps down from the root. */
export type TermPath = readonly ('fn' | 'arg' | 'body')[];

/** Which redex to reduce first: leftmost-outermost (`normal`) or leftmost-innermost (`applicative`). */
export type Strategy = 'normal' | 'applicative';

/** Terms printed by name when a subterm is α-equivalent to them, e.g. `{ true: λt.λf.t }`. */
export type Names = Readonly<Record<string, Term>>;

export interface Step {
	readonly kind: 'β' | 'α';
	readonly before: Term;
	readonly after: Term;
	/** The redex this step works on (an application whose function is a λ). */
	readonly redex: TermPath;
	/** β: where copies of the argument are in `after`. */
	readonly copies: readonly TermPath[];
	/** α: the λ that was renamed (same path in `before` and `after`). */
	readonly renamed?: TermPath;
}

export interface Reduction {
	readonly start: Term;
	readonly steps: readonly Step[];
	readonly result: Term;
	/** `loops`: a β-step came back to an earlier term (up to α), so it never ends. `limit`: stopped after `maxSteps`. */
	readonly status: 'normal form' | 'loops' | 'limit';
}

// ---- construction ----

const variable = (name: string): Term => ({ kind: 'var', name });
const abstraction = (param: string, body: Term): Term => ({ kind: 'lam', param, body });
/** `apply(f, a, b)` = `(f a) b`. */
const apply = (fn: Term, ...args: Term[]): Term => args.reduce<Term>((f, arg) => ({ kind: 'app', fn: f, arg }), fn);

// ---- parsing ----

type Token = { type: 'λ' | '.' | '(' | ')'; at: number } | { type: 'name'; name: string; at: number };

const NAME = /[^\s\\λ.()[\]]+/y;

function tokenize(src: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;
	while (i < src.length) {
		const c = src[i];
		if (/\s/.test(c)) i++;
		else if (c === 'λ' || c === '\\') tokens.push({ type: 'λ', at: i++ });
		else if (c === '.' || c === '(' || c === ')') tokens.push({ type: c, at: i++ });
		else {
			NAME.lastIndex = i;
			const m = NAME.exec(src);
			if (!m) throw new Error(`lambda.parse(): unexpected "${c}" at position ${i} in "${src}"`);
			tokens.push({ type: 'name', name: m[0], at: i });
			i += m[0].length;
		}
	}
	return tokens;
}

/**
 * Parse `λx.e` (or `\x.e`), application by juxtaposition and parentheses.
 * Application is left-associative (`f a b` = `(f a) b`) and a λ body extends
 * as far right as possible (`λx.x y` = `λx.(x y)`). `λx y.e` = `λx.λy.e`.
 */
function parse(src: string): Term {
	const tokens = tokenize(src);
	let i = 0;
	const fail = (what: string): never => {
		const at = tokens[i]?.at ?? src.length;
		throw new Error(`lambda.parse(): ${what} at position ${at} in "${src}"`);
	};
	const peek = () => tokens[i];

	function term(): Term {
		if (peek()?.type === 'λ') {
			i++;
			const params: string[] = [];
			for (let t = peek(); t?.type === 'name'; t = peek()) {
				params.push(t.name);
				i++;
			}
			if (params.length === 0) fail('expected a parameter name after λ');
			if (peek()?.type !== '.') fail('expected "." after the λ parameters');
			i++;
			const body = term();
			return params.reduceRight((b, p) => abstraction(p, b), body);
		}
		const parts: Term[] = [];
		for (let t = peek(); t && (t.type === 'name' || t.type === '(' || t.type === 'λ'); t = peek()) {
			if (t.type === 'λ') {
				parts.push(term()); // a λ in an application runs to the end
				break;
			}
			parts.push(atom());
		}
		if (parts.length === 0) fail('expected a term');
		return apply(parts[0], ...parts.slice(1));
	}

	function atom(): Term {
		const t = peek();
		if (t?.type === 'name') {
			i++;
			return variable(t.name);
		}
		i++; // '('
		const inner = term();
		if (peek()?.type !== ')') fail('expected ")"');
		i++;
		return inner;
	}

	const result = term();
	if (i < tokens.length) fail(`unexpected "${src[tokens[i].at]}"`);
	return result;
}

// ---- structure ----

function freeVars(t: Term): Set<string> {
	switch (t.kind) {
		case 'var':
			return new Set([t.name]);
		case 'lam': {
			const inner = freeVars(t.body);
			inner.delete(t.param);
			return inner;
		}
		case 'app':
			return new Set([...freeVars(t.fn), ...freeVars(t.arg)]);
	}
}

/** Same term up to renaming of bound variables. */
function alphaEq(a: Term, b: Term, envA = new Map<string, number>(), envB = new Map<string, number>()): boolean {
	if (a.kind === 'var' && b.kind === 'var') {
		const ia = envA.get(a.name);
		const ib = envB.get(b.name);
		return ia === undefined && ib === undefined ? a.name === b.name : ia === ib;
	}
	if (a.kind === 'lam' && b.kind === 'lam') {
		const depth = envA.size + 1;
		return alphaEq(a.body, b.body, new Map(envA).set(a.param, depth), new Map(envB).set(b.param, depth));
	}
	if (a.kind === 'app' && b.kind === 'app') return alphaEq(a.fn, b.fn, envA, envB) && alphaEq(a.arg, b.arg, envA, envB);
	return false;
}

function at(t: Term, path: TermPath): Term {
	let cur = t;
	for (const step of path) {
		if (step === 'body' && cur.kind === 'lam') cur = cur.body;
		else if ((step === 'fn' || step === 'arg') && cur.kind === 'app') cur = cur[step];
		else throw new Error(`lambda.at(): no "${step}" in a ${cur.kind} (path ${path.join('/')})`);
	}
	return cur;
}

function replaceAt(t: Term, path: TermPath, sub: Term): Term {
	if (path.length === 0) return sub;
	const [step, ...rest] = path;
	if (step === 'body' && t.kind === 'lam') return abstraction(t.param, replaceAt(t.body, rest, sub));
	if (step === 'fn' && t.kind === 'app') return apply(replaceAt(t.fn, rest, sub), t.arg);
	if (step === 'arg' && t.kind === 'app') return apply(t.fn, replaceAt(t.arg, rest, sub));
	throw new Error(`lambda.replaceAt(): no "${step}" in a ${t.kind}`);
}

/** `name`, `name'`, `name''`, … whichever is first not in `avoid`. */
function fresh(name: string, avoid: Set<string>): string {
	let candidate = `${name}'`;
	while (avoid.has(candidate)) candidate += "'";
	return candidate;
}

/** Replace the free occurrences of `x` in `t` by `s`, renaming binders that would capture free variables of `s`. */
function subst(t: Term, x: string, s: Term, fvS = freeVars(s)): Term {
	switch (t.kind) {
		case 'var':
			return t.name === x ? s : t;
		case 'app':
			return apply(subst(t.fn, x, s, fvS), subst(t.arg, x, s, fvS));
		case 'lam': {
			if (t.param === x) return t; // x is shadowed: nothing to replace below
			if (fvS.has(t.param) && freeVars(t.body).has(x)) {
				const renamed = rename(t, fresh(t.param, new Set([...fvS, ...freeVars(t.body), x])));
				return subst(renamed, x, s, fvS);
			}
			return abstraction(t.param, subst(t.body, x, s, fvS));
		}
	}
}

/** α-rename the parameter of a λ (the new name must not be free in its body). */
function rename(t: Term, to: string): Term {
	if (t.kind !== 'lam') throw new Error(`lambda.rename(): expected a λ, got a ${t.kind}`);
	return abstraction(to, subst(t.body, t.param, variable(to)));
}

/** Paths of the free occurrences of `x` in `t`. */
function occurrences(t: Term, x: string, path: TermPath = []): TermPath[] {
	switch (t.kind) {
		case 'var':
			return t.name === x ? [path] : [];
		case 'lam':
			return t.param === x ? [] : occurrences(t.body, x, [...path, 'body']);
		case 'app':
			return [...occurrences(t.fn, x, [...path, 'fn']), ...occurrences(t.arg, x, [...path, 'arg'])];
	}
}

/** Every redex `(λx.e1) e2`, outer before inner, left to right (the order they start in the printed term). */
function redexes(t: Term, path: TermPath = []): TermPath[] {
	switch (t.kind) {
		case 'var':
			return [];
		case 'lam':
			return redexes(t.body, [...path, 'body']);
		case 'app':
			return [...(t.fn.kind === 'lam' ? [path] : []), ...redexes(t.fn, [...path, 'fn']), ...redexes(t.arg, [...path, 'arg'])];
	}
}

const isPrefix = (p: TermPath, q: TermPath) => p.length < q.length && p.every((s, i) => q[i] === s);

/** The redex a strategy reduces next, or null in normal form. */
function nextRedex(t: Term, strategy: Strategy): TermPath | null {
	const all = redexes(t);
	if (strategy === 'normal') return all[0] ?? null;
	// leftmost of the innermost redexes (those containing no other redex)
	return all.find((r) => !all.some((q) => isPrefix(r, q))) ?? null;
}

/** Inside `body` (of `λx.body` applied to an argument with free variables `fv`): the first λ that would capture one of them. */
function captureAt(body: Term, x: string, fv: Set<string>, path: TermPath = []): TermPath | null {
	switch (body.kind) {
		case 'var':
			return null;
		case 'app':
			return captureAt(body.fn, x, fv, [...path, 'fn']) ?? captureAt(body.arg, x, fv, [...path, 'arg']);
		case 'lam':
			if (body.param === x) return null;
			if (fv.has(body.param) && freeVars(body.body).has(x)) return path;
			return captureAt(body.body, x, fv, [...path, 'body']);
	}
}

/** Reduce the redex at `path`: an α-step first if a binder in the body would capture the argument's free variables, else β. */
function reduceAt(t: Term, path: TermPath): Step {
	const redex = at(t, path);
	if (redex.kind !== 'app' || redex.fn.kind !== 'lam') throw new Error(`lambda.reduceAt(): no redex at ${path.join('/') || 'the root'}`);
	const { param, body } = redex.fn;
	const capture = captureAt(body, param, freeVars(redex.arg));
	if (capture) {
		const renamed: TermPath = [...path, 'fn', 'body', ...capture];
		const binder = at(t, renamed) as Extract<Term, { kind: 'lam' }>;
		const to = fresh(binder.param, new Set([...freeVars(redex.arg), ...freeVars(binder.body), ...freeVars(t)]));
		return { kind: 'α', before: t, after: replaceAt(t, renamed, rename(binder, to)), redex: path, copies: [], renamed };
	}
	return {
		kind: 'β',
		before: t,
		after: replaceAt(t, path, subst(body, param, redex.arg)),
		redex: path,
		copies: occurrences(body, param).map((p) => [...path, ...p])
	};
}

function step(t: Term, strategy: Strategy = 'normal'): Step | null {
	const path = nextRedex(t, strategy);
	return path ? reduceAt(t, path) : null;
}

/** Reduce until normal form, a loop (Ω → Ω), or `maxSteps`. */
function reduce(t: Term, { strategy = 'normal', maxSteps = 100, detectLoops = true }: { strategy?: Strategy; maxSteps?: number; detectLoops?: boolean } = {}): Reduction {
	const steps: Step[] = [];
	const seen: Term[] = [t];
	let cur = t;
	while (steps.length < maxSteps) {
		const s = step(cur, strategy);
		if (!s) return { start: t, steps, result: cur, status: 'normal form' };
		steps.push(s);
		cur = s.after;
		if (s.kind === 'β') {
			if (detectLoops && seen.some((prev) => alphaEq(prev, cur))) return { start: t, steps, result: cur, status: 'loops' };
			seen.push(cur);
		}
	}
	return { start: t, steps, result: cur, status: step(cur, strategy) ? 'limit' : 'normal form' };
}

/** Number of β-steps in a reduction (α-steps are free). */
const betaSteps = (r: Reduction) => r.steps.filter((s) => s.kind === 'β').length;

/** Replace free variables that have a definition (`{ true: … }`) by it, recursively. */
function expand(t: Term, defs: Names, bound: ReadonlySet<string> = new Set(), expanding: readonly string[] = []): Term {
	switch (t.kind) {
		case 'var': {
			if (bound.has(t.name) || !Object.hasOwn(defs, t.name)) return t;
			if (expanding.includes(t.name)) {
				throw new Error(`lambda.expand(): the definition of "${t.name}" refers to itself (${[...expanding, t.name].join(' → ')}); definitions can't be recursive`);
			}
			return expand(defs[t.name], defs, new Set(), [...expanding, t.name]);
		}
		case 'lam':
			return abstraction(t.param, expand(t.body, defs, new Set([...bound, t.param]), expanding));
		case 'app':
			return apply(expand(t.fn, defs, bound, expanding), expand(t.arg, defs, bound, expanding));
	}
}

// ---- printing ----

export interface PrintedToken {
	readonly text: string;
	readonly start: number;
	readonly role: 'var' | 'param' | 'lambda' | 'dot' | 'paren' | 'name';
	/** For `lambda`, `dot`, `param` and bound `var`s: the path of the binding λ (`fn/body`). */
	readonly binder?: string;
}

export interface Printed {
	readonly text: string;
	readonly tokens: readonly PrintedToken[];
	/** Character range [start, end) of every subterm, by path (`fn/arg`, root = ''). */
	readonly ranges: ReadonlyMap<string, readonly [number, number]>;
}

const key = (path: TermPath) => path.join('/');

const nameOf = (t: Term, names: Names | undefined) => names && Object.keys(names).find((n) => alphaEq(t, names[n]));

/** Print with minimal parentheses (λ terms in function or argument position are wrapped), recording where each subterm is. */
function layout(t: Term, names?: Names): Printed {
	let out = '';
	const tokens: PrintedToken[] = [];
	const ranges = new Map<string, readonly [number, number]>();
	const emit = (s: string, role: PrintedToken['role'], binder?: string) => {
		tokens.push({ text: s, start: out.length, role, ...(binder !== undefined && { binder }) });
		out += s;
	};

	function go(t: Term, path: TermPath, scope: ReadonlyMap<string, string>, named: string | undefined) {
		const start = out.length;
		if (named) emit(named, 'name');
		else if (t.kind === 'var') emit(t.name, 'var', scope.get(t.name));
		else if (t.kind === 'lam') {
			const k = key(path);
			emit('λ', 'lambda', k);
			emit(t.param, 'param', k);
			emit('.', 'dot', k);
			const body: TermPath = [...path, 'body'];
			go(t.body, body, new Map(scope).set(t.param, k), nameOf(t.body, names));
		} else {
			const fn: TermPath = [...path, 'fn'];
			const arg: TermPath = [...path, 'arg'];
			const fnName = nameOf(t.fn, names);
			const argName = nameOf(t.arg, names);
			wrapped(!fnName && t.fn.kind === 'lam', () => go(t.fn, fn, scope, fnName));
			out += ' ';
			wrapped(!argName && t.arg.kind !== 'var', () => go(t.arg, arg, scope, argName));
		}
		ranges.set(key(path), [start, out.length]);
	}
	function wrapped(parens: boolean, inner: () => void) {
		if (parens) emit('(', 'paren');
		inner();
		if (parens) emit(')', 'paren');
	}

	go(t, [], new Map(), nameOf(t, names));
	return { text: out, tokens, ranges };
}

const print = (t: Term, names?: Names) => layout(t, names).text;

/** Racket syntax: `(λ (x) e)` and `(f a)`. With `uncurry`, nested λs and applications are merged: `(λ (x y) e)`, `(f a b)`. */
function toRacket(t: Term, { uncurry = false }: { uncurry?: boolean } = {}): string {
	const go = (t: Term): string => {
		switch (t.kind) {
			case 'var':
				return t.name;
			case 'lam': {
				const params = [t.param];
				let body = t.body;
				while (uncurry && body.kind === 'lam') {
					params.push(body.param);
					body = body.body;
				}
				return `(λ (${params.join(' ')}) ${go(body)})`;
			}
			case 'app': {
				const args = [t.arg];
				let fn = t.fn;
				while (uncurry && fn.kind === 'app') {
					args.unshift(fn.arg);
					fn = fn.fn;
				}
				return `(${[fn, ...args].map(go).join(' ')})`;
			}
		}
	};
	return go(t);
}

// ---- Racket ----

/** An S-expression: an atom or a list. `'x` reads as `(quote x)`. */
export type SExpr = string | readonly SExpr[];

function readRacket(src: string): SExpr[] {
	const tokens = src.replace(/;[^\n]*/g, '').match(/[()[\]']|[^\s()[\]']+/g) ?? [];
	let i = 0;
	function read(): SExpr {
		const t = tokens[i++];
		if (t === undefined) throw new Error(`lambda.readRacket(): unexpected end of input in "${src}"; is a ")" missing?`);
		if (t === "'") return ['quote', read()];
		if (t === '(' || t === '[') {
			const close = t === '(' ? ')' : ']';
			const list: SExpr[] = [];
			while (tokens[i] !== close) {
				if (i >= tokens.length) throw new Error(`lambda.readRacket(): missing "${close}" in "${src}"`);
				list.push(read());
			}
			i++;
			return list;
		}
		if (t === ')' || t === ']') throw new Error(`lambda.readRacket(): unexpected "${t}" in "${src}"`);
		return t;
	}
	const forms: SExpr[] = [];
	while (i < tokens.length) forms.push(read());
	return forms;
}

const isLambdaKeyword = (s: SExpr) => s === 'lambda' || s === 'λ';

/**
 * Translate a Racket program (zero or more `define`s, then one expression)
 * into a λ-term, following the usual translation:
 *
 *   x, 'x → x            (R1 R2) → [R1] [R2]       (λ (x) R) → λx.[R]
 *   (λ (x y) R) → λx.λy.[R]                         (f R1 R2) → [f] [R1] [R2]
 *   (if B T E) → [B] [T] [E]                        (define x R) S → (λx.[S]) [R]
 *   (let ([x R]) S) → (λx.[S]) [R]                  (cond [B1 E1] … [else E]) → nested ifs
 *
 * Other names (`true`, `cons`, `first`, …) stay free variables; `expand` them with `lambda.prelude`.
 */
function fromRacket(src: string): Term {
	const forms = readRacket(src);
	if (forms.length === 0) throw new Error('lambda.fromRacket(): the program is empty');
	return program(forms);

	function program(forms: readonly SExpr[]): Term {
		const [first, ...rest] = forms;
		if (Array.isArray(first) && first[0] === 'define') {
			if (rest.length === 0) throw new Error('lambda.fromRacket(): a program must end with an expression after its defines');
			const [, target, ...body] = first;
			if (Array.isArray(target)) {
				// (define (f x y) body) = (define f (λ (x y) body))
				const [name, ...params] = target;
				return apply(abstraction(atomName(name), program(rest)), lambdaOf(params, body[0]));
			}
			return apply(abstraction(atomName(target), program(rest)), expr(body[0]));
		}
		if (rest.length > 0) throw new Error(`lambda.fromRacket(): only defines can come before the final expression, found ${show(first)}`);
		return expr(first);
	}

	function expr(e: SExpr | undefined): Term {
		if (e === undefined) throw new Error('lambda.fromRacket(): missing expression');
		if (typeof e === 'string') return variable(e);
		if (e.length === 0) throw new Error('lambda.fromRacket(): () has no meaning; write empty');
		const [head, ...args] = e;
		if (head === 'quote') return variable(atomName(args[0]));
		if (isLambdaKeyword(head)) {
			const [params, body] = args;
			if (!Array.isArray(params)) throw new Error(`lambda.fromRacket(): expected a parameter list in ${show(e)}`);
			return lambdaOf(params, body);
		}
		if (head === 'if') {
			if (args.length !== 3) throw new Error(`lambda.fromRacket(): if needs a test and two branches in ${show(e)}`);
			return apply(expr(args[0]), expr(args[1]), expr(args[2]));
		}
		if (head === 'let') {
			const [bindings, body] = args;
			if (!Array.isArray(bindings)) throw new Error(`lambda.fromRacket(): expected bindings in ${show(e)}`);
			const pairs = bindings.map((b) => (Array.isArray(b) ? b : [b]));
			return apply(
				pairs.reduceRight<Term>((acc, [name]) => abstraction(atomName(name), acc), expr(body)),
				...pairs.map(([, value]) => expr(value))
			);
		}
		if (head === 'cond') return cond(args, e);
		if (head === 'define') throw new Error(`lambda.fromRacket(): define is only allowed at the top level, found ${show(e)}`);
		if (args.length === 0) throw new Error(`lambda.fromRacket(): ${show(e)} calls a function with no arguments, which λ-calculus doesn't have`);
		return apply(expr(head), ...args.map(expr));
	}

	function cond(clauses: readonly SExpr[], whole: SExpr): Term {
		const [clause, ...rest] = clauses;
		if (!Array.isArray(clause) || clause.length !== 2) throw new Error(`lambda.fromRacket(): each cond clause is [test answer] in ${show(whole)}`);
		const [test, answer] = clause;
		if (test === 'else') return expr(answer);
		if (rest.length === 0) throw new Error(`lambda.fromRacket(): cond needs an else clause in ${show(whole)}`);
		return apply(expr(test), expr(answer), cond(rest, whole));
	}

	function lambdaOf(params: readonly SExpr[], body: SExpr | undefined): Term {
		if (params.length === 0) throw new Error('lambda.fromRacket(): a λ needs at least one parameter');
		return params.reduceRight<Term>((acc, p) => abstraction(atomName(p), acc), expr(body));
	}
}

function atomName(e: SExpr | undefined): string {
	if (typeof e !== 'string') throw new Error(`lambda.fromRacket(): expected a name, found ${e === undefined ? 'nothing' : show(e)}`);
	return e;
}

const show = (e: SExpr): string => (typeof e === 'string' ? e : `(${e.map(show).join(' ')})`);

// ---- the lecture's encodings ----

/** Each definition may use the ones above it. */
const PRELUDE_SOURCE: [string, string][] = [
	['true', 'λt.λf.t'],
	['false', 'λt.λf.f'],
	['if', 'λb.λt.λe.b t e'],
	['not', 'λb.b false true'],
	['and', 'λa.λb.a b false'],
	['or', 'λa.λb.a true b'],
	['cons', 'λf.λr.λs.s f r'],
	['first', 'λc.c true'],
	['rest', 'λc.c false'],
	['empty', 'λs.true'],
	['empty?', 'λc.c (λf.λr.false)']
];

const prelude: Names = PRELUDE_SOURCE.reduce<Record<string, Term>>((defs, [name, src]) => ({ ...defs, [name]: expand(parse(src), defs) }), {});

/** λ-calculus helpers. Terms are plain immutable data (`{ kind: 'var' | 'lam' | 'app', … }`). */
export const lambda = {
	parse,
	print,
	layout,
	toRacket,
	readRacket,
	fromRacket,
	variable,
	abstraction,
	apply,
	freeVars,
	alphaEq,
	at,
	replaceAt,
	subst,
	rename,
	occurrences,
	redexes,
	nextRedex,
	reduceAt,
	step,
	reduce,
	betaSteps,
	expand,
	/** `true`, `false`, `if`, `not`, `and`, `or`, `cons`, `first`, `rest`, `empty`, `empty?` as closed λ-terms. */
	prelude,
	/** The source of each prelude definition, in terms of the earlier ones (`first` = `λc.c true`). */
	preludeSource: Object.fromEntries(PRELUDE_SOURCE) as Readonly<Record<string, string>>,
	pathKey: key
};

// ---- drawing ----

/** Colours for bound variables, one per λ in order of appearance (so `λx` and its `x`s match). */
export const BINDER_COLORS = [colors.blue, colors.green, colors.purple, colors.teal, colors.orange, colors.pink] as const;

/** Binder path → colour, in the order the λs appear in the printed term. */
export function binderColors(printed: Printed): Map<string, string> {
	const out = new Map<string, string>();
	for (const t of printed.tokens) {
		if (t.role === 'lambda' && t.binder !== undefined && !out.has(t.binder)) out.set(t.binder, BINDER_COLORS[out.size % BINDER_COLORS.length]);
	}
	return out;
}

/** Width of one character cell, as a fraction of the font size. */
export const CELL = 0.6;

export interface LambdaTextParams {
	/** The term, or λ source (`'(λx.x) y'`). */
	term: Term | string;
	/** Left end of the text (`anchor: 'start'`) or its middle, on the text's vertical centre. */
	at: Vec2;
	anchor?: 'start' | 'middle';
	/** Print subterms equal to these as their name (e.g. `lambda.prelude`). */
	names?: Names;
	/** Box this subterm (the redex reduced next). */
	redex?: TermPath;
	/** Underline these subterms, e.g. the argument of the redex or where its copies landed. */
	marks?: readonly TermPath[];
	/** Colour of the redex box. Default yellow. */
	redexColor?: string;
	/** Colour of the underlines. Default pink. */
	markColor?: string;
	/** Colour each λ and the variables it binds alike. Default true. */
	colorBinders?: boolean;
	/** Colours of free variables by name, e.g. to match where they are bound outside this term. */
	freeColors?: Readonly<Record<string, string>>;
	/** Extra offset of the whole text in px (+y up); `lambdaTrace` stacks lines with it. */
	offset?: Vec2;
}

export const lambdaText = defineObject<LambdaTextParams>(
	{
		name: 'lambdaText',
		category: 'cs',
		description:
			'A λ-calculus term as monospaced text. Each λ and the variables it binds share a colour; a redex can be boxed and subterms underlined (by path). Terms come from `lambda.parse` (helpers in the `lambda` object: parse, print, reduce, fromRacket, prelude).',
		usage: `const t = lambda.parse('(λx.x x) (λy.y)');
lambdaText({ term: t, at: [-4, 2], redex: lambda.nextRedex(t, 'normal') ?? undefined, marks: [['arg']] })
lambdaText({ term: lambda.parse('first (cons a b)'), at: [0, 0], anchor: 'middle', names: lambda.prelude })`,
		example: (lambdaText) => lambdaText({ term: '(λx.λy.x y) (λz.z) w', at: [0, 0], anchor: 'middle', redex: ['fn'], marks: [['fn', 'arg']] })
	},
	({ term, at, anchor = 'start', names, redex, marks = [], redexColor = colors.yellow, markColor = colors.pink, colorBinders = true, freeColors = {}, offset = [0, 0], fontSize = 18 }) => {
		const t = typeof term === 'string' ? parse(term) : term;
		const printed = layout(t, names);
		const cell = fontSize * CELL;
		const x0 = offset[0] - (anchor === 'middle' ? (printed.text.length * cell) / 2 : 0);
		const y0 = offset[1];
		const palette = colorBinders ? binderColors(printed) : new Map<string, string>();
		// a path inside a subterm printed by name marks the whole name
		const range = (path: TermPath) => {
			for (let n = path.length; n >= 0; n--) {
				const r = printed.ranges.get(key(path.slice(0, n)));
				if (r) return r;
			}
			throw new Error(`no subterm at path "${key(path)}" in ${printed.text}`);
		};

		const parts: Child[] = [];
		if (redex) {
			const [s, e] = range(redex);
			parts.push(
				marker({
					at,
					path: geometry.rectPath([x0 + ((s + e) / 2) * cell, y0], (e - s) * cell + 8, fontSize * 1.45, 5),
					color: redexColor,
					fill: 'currentColor',
					fillOpacity: 0.14,
					strokeWidth: 1.5
				})
			);
		}
		for (const path of marks) {
			const [s, e] = range(path);
			const y = y0 - fontSize * 0.62;
			parts.push(marker({ at, path: geometry.polylinePath([[x0 + s * cell + 1, y], [x0 + e * cell - 1, y]]), color: markColor, strokeWidth: 2.5, lineCap: 'round' }));
		}
		for (const token of printed.tokens) {
			const binderColor = token.binder !== undefined ? palette.get(token.binder) : undefined;
			const freeColor = token.role === 'var' && token.binder === undefined ? freeColors[token.text] : undefined;
			const color =
				token.role === 'paren' || token.role === 'dot' || token.role === 'lambda'
					? colors.muted
					: (binderColor ?? freeColor ?? colors.foreground);
			[...token.text].forEach((ch, i) =>
				parts.push(
					text({
						text: ch,
						at,
						offset: [x0 + (token.start + i + 0.5) * cell, y0],
						baseline: 'middle',
						fontFamily: 'mono',
						fontSize,
						fontWeight: token.role === 'name' ? 600 : 'normal',
						color
					})
				)
			);
		}
		return group(parts);
	}
);
