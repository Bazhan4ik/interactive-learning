/**
 * Runs compiled scene code in the chat iframe. The host's Content Security
 * Policy forbids `eval`/`new Function` (and WebAssembly), so the code is run
 * by Sval, a JavaScript interpreter written in JavaScript. Only the scene's
 * own code is interpreted; the engine and library it calls run natively.
 */
import type { AnyScene } from '#engine';
import Sval from 'sval';
import { sceneFromExports, sceneRequire } from '../module';

export function runScene(js: string): AnyScene {
	const interpreter = new Sval({ ecmaVer: 'latest', sourceType: 'script', sandBox: true });
	interpreter.import({ require: sceneRequire });
	interpreter.run(js);
	return sceneFromExports(interpreter.exports);
}
