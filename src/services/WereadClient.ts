/**
 * WereadClient - API client for WeChat Reading
 */
import { Effect } from "effect";
import { ApiError, NetworkError } from "../domain/errors.js";
import type {
	BookDetail,
	BookProgress,
	Cookie,
	HighlightResponse,
	NotebookEntry,
	ReviewResponse,
	ShelfResponse,
} from "../domain/types.js";

const BASE_URL = "https://weread.qq.com";

const USER_AGENT =
	"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const cookiesToString = (cookies: Cookie[]): string =>
	cookies
		.map((c) => {
			const value = c.value.includes("%") ? decodeURIComponent(c.value) : c.value;
			return `${c.name}=${value}`;
		})
		.join(";");

const makeHeaders = (cookies: Cookie[]): HeadersInit => ({
	"User-Agent": USER_AGENT,
	"Accept-Encoding": "gzip, deflate, br",
	"Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
	Accept: "application/json, text/plain, */*",
	"Content-Type": "application/json",
	Cookie: cookiesToString(cookies),
});

const fetchJson = <T>(
	url: string,
	cookies: Cookie[],
	endpoint: string,
	options?: RequestInit,
): Effect.Effect<T, ApiError | NetworkError> =>
	Effect.gen(function* () {
		const response = yield* Effect.tryPromise({
			try: () =>
				fetch(url, {
					...options,
					headers: makeHeaders(cookies),
				}),
			catch: () =>
				new NetworkError({
					url,
					message: `Failed to connect to ${endpoint}`,
				}),
		});

		if (!response.ok) {
			return yield* new ApiError({
				code: response.status,
				message: `HTTP ${response.status}: ${response.statusText}`,
				endpoint,
			});
		}

		const json = yield* Effect.tryPromise({
			try: () => response.json() as Promise<T & { errcode?: number; errmsg?: string }>,
			catch: () =>
				new ApiError({
					code: -1,
					message: "Failed to parse response JSON",
					endpoint,
				}),
		});

		// Check for API-level errors
		if (json.errcode && json.errcode !== 0) {
			if (json.errcode === -2012) {
				return yield* new ApiError({
					code: json.errcode,
					message: "Cookie expired. Please login again.",
					endpoint,
				});
			}
			return yield* new ApiError({
				code: json.errcode,
				message: json.errmsg || `API error: ${json.errcode}`,
				endpoint,
			});
		}

		return json;
	});

export class WereadClient extends Effect.Service<WereadClient>()("WereadClient", {
	succeed: {
		getNotebooks: (cookies: Cookie[]): Effect.Effect<NotebookEntry[], ApiError | NetworkError> =>
			Effect.gen(function* () {
				const endpoint = "/api/user/notebook";
				const url = `${BASE_URL}${endpoint}`;

				interface NotebookResponse {
					books: NotebookEntry[];
				}

				const data = yield* fetchJson<NotebookResponse>(url, cookies, endpoint);
				return data.books || [];
			}),

		getHighlights: (
			bookId: string,
			cookies: Cookie[],
		): Effect.Effect<HighlightResponse, ApiError | NetworkError> => {
			const endpoint = "/web/book/bookmarklist";
			const url = `${BASE_URL}${endpoint}?bookId=${bookId}`;
			return fetchJson<HighlightResponse>(url, cookies, endpoint);
		},

		getReviews: (
			bookId: string,
			cookies: Cookie[],
		): Effect.Effect<ReviewResponse, ApiError | NetworkError> => {
			const endpoint = "/web/review/list";
			const url = `${BASE_URL}${endpoint}?bookId=${bookId}&listType=11&mine=1&synckey=0`;
			return fetchJson<ReviewResponse>(url, cookies, endpoint);
		},

		getBookDetail: (
			bookId: string,
			cookies: Cookie[],
		): Effect.Effect<BookDetail, ApiError | NetworkError> => {
			const endpoint = "/web/book/info";
			const url = `${BASE_URL}${endpoint}?bookId=${bookId}`;
			return fetchJson<BookDetail>(url, cookies, endpoint);
		},

		getProgress: (
			bookId: string,
			cookies: Cookie[],
		): Effect.Effect<BookProgress, ApiError | NetworkError> => {
			const endpoint = "/web/book/getProgress";
			const url = `${BASE_URL}${endpoint}?bookId=${bookId}`;
			return fetchJson<BookProgress>(url, cookies, endpoint);
		},

		getShelf: (cookies: Cookie[]): Effect.Effect<ShelfResponse, ApiError | NetworkError> =>
			Effect.gen(function* () {
				const endpoint = "/web/shelf";
				const url = `${BASE_URL}${endpoint}`;

				const response = yield* Effect.tryPromise({
					try: () =>
						fetch(url, {
							headers: {
								...makeHeaders(cookies),
								Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
							},
						}),
					catch: () =>
						new NetworkError({
							url,
							message: "Failed to fetch shelf",
						}),
				});

				if (!response.ok) {
					return yield* new ApiError({
						code: response.status,
						message: `HTTP ${response.status}: ${response.statusText}`,
						endpoint,
					});
				}

				const html = yield* Effect.tryPromise({
					try: () => response.text(),
					catch: () =>
						new ApiError({
							code: -1,
							message: "Failed to read HTML response",
							endpoint,
						}),
				});

				const markers = ["window.__INITIAL_STATE__ = ", "window.__INITIAL_STATE__=", "__INITIAL_STATE__:"];
				let startIdx = -1;
				let startMarker = "";

				for (const marker of markers) {
					startIdx = html.indexOf(marker);
					if (startIdx !== -1) {
						startMarker = marker;
						break;
					}
				}

				if (startIdx === -1) {
					return yield* new ApiError({
						code: -1,
						message: "Failed to find shelf data in HTML",
						endpoint,
					});
				}

				const jsonStart = startIdx + startMarker.length;
				let braceCount = 0;
				let jsonEnd = jsonStart;
				let inString = false;
				let escapeNext = false;

				for (let i = jsonStart; i < html.length; i++) {
					const char = html[i];

					if (escapeNext) {
						escapeNext = false;
						continue;
					}

					if (char === "\\") {
						escapeNext = true;
						continue;
					}

					if (char === '"') {
						inString = !inString;
						continue;
					}

					if (inString) continue;

					if (char === "{") {
						braceCount++;
					} else if (char === "}") {
						braceCount--;
						if (braceCount === 0) {
							jsonEnd = i + 1;
							break;
						}
					}
				}

				if (braceCount !== 0) {
					return yield* new ApiError({
						code: -1,
						message: "Failed to parse shelf data from HTML",
						endpoint,
					});
				}

				const jsonStr = html.substring(jsonStart, jsonEnd);

				const state = yield* Effect.try({
					try: () => JSON.parse(jsonStr) as { shelf: ShelfResponse },
					catch: (err) =>
						new ApiError({
							code: -1,
							message: `Failed to parse JSON from __INITIAL_STATE__: ${err}`,
							endpoint,
						}),
				});

				return state.shelf;
			}),
	},
	accessors: true,
}) {}

export const WereadClientLive = WereadClient.Default;
