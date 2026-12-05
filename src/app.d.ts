// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}

	// File System Access API parts that only Chromium has, so TypeScript's DOM types lack them.
	interface FileSystemHandle {
		queryPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
		requestPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
	}
	interface Window {
		showDirectoryPicker?(options?: { id?: string; mode?: 'read' | 'readwrite' }): Promise<FileSystemDirectoryHandle>;
	}
}

export {};
