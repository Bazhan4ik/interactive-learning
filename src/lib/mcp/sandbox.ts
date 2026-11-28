/**
 * Runs scene code from a chat in a QuickJS (WebAssembly) sandbox, never in
 * Node itself: anyone who can reach `/mcp` can send code, and inside QuickJS
 * it can't touch the file system, the network or `process`. Each call gets a
 * fresh runtime with a memory limit and a deadline.
 */
import variant from '@jitl/quickjs-singlefile-cjs-release-sync';
import { newQuickJSWASMModuleFromVariant, shouldInterruptAfterDeadline, type QuickJSWASMModule } from 'quickjs-emscripten-core';
import type { SandboxResult } from './sandbox-entry';

// A glob instead of a plain import so a missing build gives a clear error.
const bundles = import.meta.glob<string>('./generated/sandbox.js', { query: '?raw', import: 'default', eager: true });

let quickjs: Promise<QuickJSWASMModule> | undefined;

export interface SandboxOptions {
	/** Wall-clock budget for loading the engine and checking the scene. */
	timeoutMs?: number;
	memoryLimitBytes?: number;
}

/** Run compiled scene code (see `compileScene`) and check the scene. */
export async function validateInSandbox(js: string, opts: SandboxOptions = {}): Promise<SandboxResult> {
	const { timeoutMs = 4000, memoryLimitBytes = 128 * 1024 * 1024 } = opts;
	const bundle = bundles['./generated/sandbox.js'];
	if (!bundle) throw new Error('src/lib/mcp/generated/sandbox.js is missing: run `npm run build:mcp`.');

	const runtime = (await (quickjs ??= newQuickJSWASMModuleFromVariant(variant))).newRuntime();
	runtime.setMemoryLimit(memoryLimitBytes);
	runtime.setMaxStackSize(1024 * 1024);
	runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + timeoutMs));
	const vm = runtime.newContext();
	try {
		vm.unwrapResult(vm.evalCode(bundle, 'sandbox.js')).dispose();
		const result = vm.evalCode(`validateScene(${JSON.stringify(js)})`, 'validate.js');
		if (result.error) {
			const err = vm.dump(result.error) as { name?: string; message?: string } | string;
			result.error.dispose();
			const message = typeof err === 'string' ? err : `${err.name ?? 'Error'}: ${err.message ?? ''}`;
			return {
				ok: false,
				error: /interrupted/i.test(message)
					? `the scene took longer than ${timeoutMs / 1000}s to check. Look for an endless loop, or a loop that runs far too often in \`draw\`.`
					: /out of memory/i.test(message)
						? 'the scene ran out of memory. Look for an array or string that grows without bound.'
						: message
			};
		}
		const json = vm.getString(result.value);
		result.value.dispose();
		return JSON.parse(json) as SandboxResult;
	} finally {
		vm.dispose();
		runtime.dispose();
	}
}
