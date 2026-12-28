declare global {
	namespace App {
		interface Locals {
			nutzer: { id: number; name: string; rolle: import('#lib/server/konten.ts').Rolle } | null;
		}
	}
}

export {};
