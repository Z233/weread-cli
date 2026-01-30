/**
 * AuthService - handles authentication flow
 * Priority: ENV variable > Local cache > CookieCloud
 */
import { Effect } from "effect";
import puppeteer from "puppeteer";
import {
	AuthError,
	type CookieCloudError,
	type NetworkError,
	type StorageError,
} from "../domain/errors.js";
import type { Cookie, CookieCloudConfig, UserInfo } from "../domain/types.js";
import { CookieCloud } from "./CookieCloud.js";
import { CookieStore } from "./CookieStore.js";

const WEREAD_LOGIN_URL = "https://weread.qq.com/#login";
const LOGIN_TIMEOUT_MS = 120_000; // 2 minutes

const parseCookieString = (cookieStr: string): Cookie[] => {
	if (!cookieStr) return [];
	return cookieStr.split(";").map((pair) => {
		const [name, ...valueParts] = pair.split("=");
		return {
			name: decodeURIComponent(name.trim()),
			value: decodeURIComponent(valueParts.join("=").trim()),
		};
	});
};

const getCookiesFromEnv = (): Cookie[] | undefined => {
	const envCookie = process.env.WEREAD_COOKIE;
	if (!envCookie) return undefined;
	const cookies = parseCookieString(envCookie);
	return cookies.length > 0 ? cookies : undefined;
};

const getUserInfoFromCookies = (cookies: Cookie[]): UserInfo | undefined => {
	const wrVid = cookies.find((c) => c.name === "wr_vid");
	if (!wrVid?.value) return undefined;

	return {
		vid: wrVid.value,
	};
};

function getCookieCloudConfigFromEnv(): CookieCloudConfig | undefined {
	const serverUrl = process.env.COOKIECLOUD_SERVER;
	const uuid = process.env.COOKIECLOUD_UUID;
	const password = process.env.COOKIECLOUD_PASSWORD;

	if (!serverUrl || !uuid || !password) return undefined;

	return { serverUrl, uuid, password };
}

export class AuthService extends Effect.Service<AuthService>()("AuthService", {
	effect: Effect.gen(function* () {
		const cookieStore = yield* CookieStore;
		const cookieCloud = yield* CookieCloud;

		const getCookies = (): Effect.Effect<
			Cookie[],
			AuthError | StorageError | CookieCloudError | NetworkError
		> =>
			Effect.gen(function* () {
				// 1. Check environment variable
				const envCookies = getCookiesFromEnv();
				if (envCookies) {
					console.debug("Using cookies from WEREAD_COOKIE environment variable");
					return envCookies;
				}

				// 2. Check local cache
				const localCookies = yield* cookieStore.load();
				if (localCookies.length > 0) {
					console.debug("Using cookies from local cache");
					return localCookies;
				}

				// 3. Try CookieCloud if configured
				const ccConfig = getCookieCloudConfigFromEnv();
				if (ccConfig) {
					console.debug("Attempting to fetch cookies from CookieCloud");
					const ccCookies = yield* cookieCloud.fetchCookies(ccConfig);
					// Save to local cache for future use
					yield* cookieStore.save(ccCookies);
					return ccCookies;
				}

				return yield* new AuthError({
					reason: "no_cookies",
					message:
						"No cookies found. Run 'weread login' or set WEREAD_COOKIE environment variable.",
				});
			});

		const login = (): Effect.Effect<Cookie[], AuthError | StorageError> =>
			Effect.gen(function* () {
				console.debug("Opening browser for login...");

				const browser = yield* Effect.tryPromise({
					try: () =>
						puppeteer.launch({
							headless: false,
							args: ["--no-sandbox", "--disable-setuid-sandbox"],
						}),
					catch: (error) =>
						new AuthError({
							reason: "login_failed",
							message: `Failed to launch browser: ${error}`,
						}),
				});

				const cookies = yield* Effect.tryPromise({
					try: async () => {
						const page = await browser.newPage();
						await page.goto(WEREAD_LOGIN_URL, { waitUntil: "networkidle2" });

						console.debug("Please scan the QR code to login...");

						const waitForLoginCookies = async () => {
							const startTime = Date.now();
							while (Date.now() - startTime < LOGIN_TIMEOUT_MS) {
								const cookies = await page.cookies();
								const hasVid = cookies.some((c) => c.name === "wr_vid" && c.value);
								if (hasVid) return cookies;
								await new Promise((r) => setTimeout(r, 500));
							}
							throw new Error("timeout");
						};

						const browserCookies = await waitForLoginCookies();
						await browser.close();

						return browserCookies.map((c) => ({
							name: c.name,
							value: c.value,
						}));
					},
					catch: (error) => {
						browser.close().catch(() => {});
						const errorStr = String(error);
						if (errorStr.includes("timeout")) {
							return new AuthError({
								reason: "login_timeout",
								message: "Login timed out. Please try again.",
							});
						}
						return new AuthError({
							reason: "login_failed",
							message: `Login failed: ${error}`,
						});
					},
				});

				// Save cookies to local cache
				yield* cookieStore.save(cookies);

				return cookies;
			});

		const logout = (): Effect.Effect<void, StorageError> => cookieStore.clear();

		return {
			getCookies,
			login,
			logout,
			getUserInfo: getUserInfoFromCookies,
		};
	}),
	dependencies: [CookieStore.Default, CookieCloud.Default],
	accessors: true,
}) {}

export const AuthServiceLive = AuthService.Default;
