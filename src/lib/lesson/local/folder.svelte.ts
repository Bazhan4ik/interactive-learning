/**
 * Lessons from a folder on the learner's machine, so the deployed app can
 * show lessons that were generated locally (they are git-ignored, never
 * deployed). Uses the File System Access API (Chrome, Edge): the learner
 * picks a folder once, its handle is kept in IndexedDB, and Chrome asks again
 * for permission on later visits unless they chose "Allow on every visit".
 *
 * The folder is either one lesson (it has a `lesson.ts`) or a folder of
 * lessons, like `src/lessons/`. A lesson's id is its folder name, like a
 * generated lesson's. Files are re-read on `refresh()`; lessons whose files
 * didn't change keep their object, so a changed lesson (and only it) re-mounts.
 *
 * One instance per page load, provided through context by the root layout. It
 * does nothing on the server.
 */
import { createContext } from 'svelte';
import type { LoadedLesson } from '../registry';
import type { LessonFiles } from './run';

export type FolderStatus =
	/** No File System Access API (not Chrome/Edge, or on the server). */
	| 'unsupported'
	| 'none'
	/** A folder was opened before; Chrome needs a click to allow reading it again. */
	| 'prompt'
	| 'ready';

const DB = 'learn';
const STORE = 'folders';
const KEY = 'lessons';

function idb<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest): Promise<T> {
	return new Promise((resolve, reject) => {
		const open = indexedDB.open(DB, 1);
		open.onupgradeneeded = () => open.result.createObjectStore(STORE);
		open.onerror = () => reject(open.error);
		open.onsuccess = () => {
			const db = open.result;
			const request = op(db.transaction(STORE, mode).objectStore(STORE));
			request.onsuccess = () => resolve(request.result as T);
			request.onerror = () => reject(request.error);
			request.transaction!.oncomplete = () => db.close();
		};
	});
}

/** Text files a lesson can import; everything else in the folder is ignored. */
const isSource = (name: string) => /\.(ts|js|md)$/.test(name) && !name.endsWith('.d.ts');
const isSkipped = (name: string) => name.startsWith('.') || name === 'node_modules';

/** Every source file under `dir`, by path relative to it. */
async function listFiles(dir: FileSystemDirectoryHandle, prefix = ''): Promise<Map<string, FileSystemFileHandle>> {
	const files = new Map<string, FileSystemFileHandle>();
	for await (const entry of dir.values()) {
		if (isSkipped(entry.name)) continue;
		if (entry.kind === 'file' && isSource(entry.name)) files.set(prefix + entry.name, entry);
		else if (entry.kind === 'directory') {
			for (const [path, file] of await listFiles(entry, `${prefix}${entry.name}/`)) files.set(path, file);
		}
	}
	return files;
}

/** The lesson folders in `root`: itself if it has a lesson.ts, else its subfolders that do. */
async function lessonFolders(root: FileSystemDirectoryHandle): Promise<FileSystemDirectoryHandle[]> {
	const hasManifest = (dir: FileSystemDirectoryHandle) =>
		dir.getFileHandle('lesson.ts').then(
			() => true,
			() => false
		);
	if (await hasManifest(root)) return [root];
	const folders: FileSystemDirectoryHandle[] = [];
	for await (const entry of root.values()) {
		if (entry.kind === 'directory' && !isSkipped(entry.name) && (await hasManifest(entry))) folders.push(entry);
	}
	return folders.sort((a, b) => a.name.localeCompare(b.name));
}

export class LocalLessons {
	status = $state<FolderStatus>('unsupported');
	/** `restore()` has finished: `status` is known. */
	restored = $state(false);
	/** The opened folder's name. */
	name = $state<string | null>(null);
	/** Alphabetical. */
	lessons = $state.raw<LoadedLesson[]>([]);
	/** Why the folder itself couldn't be read (a broken lesson reports in its own `error`). */
	error = $state<string | null>(null);

	#handle: FileSystemDirectoryHandle | null = null;
	#restoring: Promise<void> | null = null;
	/** Per lesson id: the files' sizes and dates it was built from, and the result. */
	#built = new Map<string, { stamp: string; loaded: LoadedLesson }>();
	#running: Promise<void> | null = null;
	#again = false;

	get supported() {
		return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
	}

	/** Restores the folder opened on an earlier visit (browser only; repeated calls wait for the first). */
	restore(): Promise<void> {
		this.#restoring ??= (async () => {
			if (this.supported) {
				this.#handle = (await idb<FileSystemDirectoryHandle | undefined>('readonly', (s) => s.get(KEY)).catch(() => undefined)) ?? null;
				await this.refresh();
			}
			this.restored = true;
		})();
		return this.#restoring;
	}

	/** Asks for a folder (needs a click). False if none was picked. */
	async open(): Promise<boolean> {
		let handle: FileSystemDirectoryHandle;
		try {
			handle = await window.showDirectoryPicker!({ id: 'lessons', mode: 'read' });
		} catch (e) {
			if (!(e instanceof DOMException && e.name === 'AbortError')) this.error = `Couldn't open the folder: ${e}`; // else cancelled
			return false;
		}
		// Not remembering it only costs picking it again next visit.
		await idb('readwrite', (s) => s.put(handle, KEY)).catch(() => {});
		this.#handle = handle;
		this.#built.clear();
		await this.refresh();
		return true;
	}

	/** Asks Chrome to allow reading the remembered folder again (needs a click). */
	async reconnect() {
		if (!this.#handle) {
			await this.open();
			return;
		}
		if ((await this.#handle.requestPermission({ mode: 'read' })) === 'granted') await this.refresh();
	}

	/** Forgets the folder. */
	async close() {
		await idb('readwrite', (s) => s.delete(KEY)).catch(() => {});
		this.#handle = null;
		this.#built.clear();
		await this.refresh();
	}

	/** Re-reads the folder; cheap when nothing changed. Overlapping calls run once more at the end. */
	refresh(): Promise<void> {
		if (this.#running) {
			this.#again = true;
			return this.#running;
		}
		this.#running = (async () => {
			do {
				this.#again = false;
				await this.#read();
			} while (this.#again);
		})().finally(() => (this.#running = null));
		return this.#running;
	}

	async #read() {
		if (!this.supported) return;
		const handle = this.#handle;
		this.name = handle?.name ?? null;
		if (!handle) {
			this.status = 'none';
			this.lessons = [];
			this.error = null;
			return;
		}
		if ((await handle.queryPermission({ mode: 'read' })) !== 'granted') {
			this.status = 'prompt';
			this.lessons = [];
			return;
		}
		try {
			const lessons = await Promise.all((await lessonFolders(handle)).map((dir) => this.#build(dir)));
			if (handle !== this.#handle) return; // another folder was opened meanwhile
			this.lessons = lessons;
			this.error = lessons.length ? null : `No lessons in “${handle.name}”: open a folder with a lesson.ts, or a folder of such folders (like src/lessons).`;
			this.status = 'ready';
		} catch (e) {
			// e.g. the folder was moved or deleted
			this.lessons = [];
			this.error = `Couldn't read “${handle.name}”: ${e instanceof Error ? e.message : String(e)}`;
			this.status = 'ready';
		}
	}

	async #build(dir: FileSystemDirectoryHandle): Promise<LoadedLesson> {
		const id = dir.name;
		const handles = await listFiles(dir);
		const files = await Promise.all([...handles].map(async ([path, h]) => [path, await h.getFile()] as const));
		const stamp = files.map(([path, f]) => `${path}:${f.size}:${f.lastModified}`).join('|');
		const built = this.#built.get(id);
		if (built?.stamp === stamp) return built.loaded;

		let loaded: LoadedLesson;
		try {
			const texts: LessonFiles = new Map(await Promise.all(files.map(async ([path, f]) => [path, await f.text()] as const)));
			// Loaded on first use: the compiler only matters to learners with a folder open.
			const { runLesson } = await import('./run');
			loaded = { id, lesson: runLesson(id, texts), error: null };
		} catch (error) {
			loaded = { id, lesson: null, error };
		}
		this.#built.set(id, { stamp, loaded });
		return loaded;
	}
}

export const [getLocalLessons, setLocalLessons] = createContext<LocalLessons>();
