import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
/**
 * CookieStore service - handles local cookie persistence
 * Storage location: ~/.config/weread/cookies.json
 */
import { Effect } from "effect";
import { StorageError } from "../domain/errors.js";
import type { Cookie } from "../domain/types.js";

const CONFIG_DIR = path.join(os.homedir(), ".config", "weread");
const COOKIES_FILE = path.join(CONFIG_DIR, "cookies.json");

const ensureConfigDir = Effect.try({
	try: () => {
		if (!fs.existsSync(CONFIG_DIR)) {
			fs.mkdirSync(CONFIG_DIR, { recursive: true });
		}
	},
	catch: (error) =>
		new StorageError({
			operation: "write",
			path: CONFIG_DIR,
			message: `Failed to create config directory: ${error}`,
		}),
});

export class CookieStore extends Effect.Service<CookieStore>()("CookieStore", {
	succeed: {
		load: (): Effect.Effect<Cookie[], StorageError> =>
			Effect.gen(function* () {
				const exists = yield* Effect.try({
					try: () => fs.existsSync(COOKIES_FILE),
					catch: () =>
						new StorageError({
							operation: "read",
							path: COOKIES_FILE,
							message: "Failed to check if cookies file exists",
						}),
				});

				if (!exists) {
					return [];
				}

				const content = yield* Effect.try({
					try: () => fs.readFileSync(COOKIES_FILE, "utf-8"),
					catch: (error) =>
						new StorageError({
							operation: "read",
							path: COOKIES_FILE,
							message: `Failed to read cookies file: ${error}`,
						}),
				});

				const cookies = yield* Effect.try({
					try: () => JSON.parse(content) as Cookie[],
					catch: (error) =>
						new StorageError({
							operation: "read",
							path: COOKIES_FILE,
							message: `Failed to parse cookies JSON: ${error}`,
						}),
				});

				return cookies;
			}),

		save: (cookies: Cookie[]): Effect.Effect<void, StorageError> =>
			Effect.gen(function* () {
				yield* ensureConfigDir;

				yield* Effect.try({
					try: () => fs.writeFileSync(COOKIES_FILE, JSON.stringify(cookies, null, 2)),
					catch: (error) =>
						new StorageError({
							operation: "write",
							path: COOKIES_FILE,
							message: `Failed to write cookies file: ${error}`,
						}),
				});
			}),

		clear: (): Effect.Effect<void, StorageError> =>
			Effect.try({
				try: () => {
					if (fs.existsSync(COOKIES_FILE)) {
						fs.unlinkSync(COOKIES_FILE);
					}
				},
				catch: (error) =>
					new StorageError({
						operation: "delete",
						path: COOKIES_FILE,
						message: `Failed to delete cookies file: ${error}`,
					}),
			}),

		exists: (): Effect.Effect<boolean, never> =>
			Effect.sync(() => {
				if (!fs.existsSync(COOKIES_FILE)) {
					return false;
				}
				try {
					const content = fs.readFileSync(COOKIES_FILE, "utf-8");
					const cookies = JSON.parse(content) as Cookie[];
					return cookies.length > 0;
				} catch {
					return false;
				}
			}),
	},
	accessors: true,
}) {}

export const CookieStoreLive = CookieStore.Default;
