import CryptoJS from "crypto-js";
/**
 * CookieCloud service - fetches cookies from CookieCloud server
 */
import { Effect } from "effect";
import { CookieCloudError, NetworkError } from "../domain/errors.js";
import type { Cookie, CookieCloudConfig } from "../domain/types.js";

interface CookieCloudResponse {
	encrypted?: string;
}

interface DecryptedData {
	cookie_data: Record<string, Array<{ domain: string; name: string; value: string }>>;
}

const decryptCookieData = (
	uuid: string,
	encrypted: string,
	password: string,
): Effect.Effect<DecryptedData, CookieCloudError> =>
	Effect.try({
		try: () => {
			const key = CryptoJS.MD5(`${uuid}-${password}`).toString().substring(0, 16);
			const decrypted = CryptoJS.AES.decrypt(encrypted, key).toString(CryptoJS.enc.Utf8);
			return JSON.parse(decrypted) as DecryptedData;
		},
		catch: () =>
			new CookieCloudError({
				reason: "decrypt_failed",
				message: "Failed to decrypt CookieCloud data. Check your password.",
			}),
	});

const extractWereadCookies = (data: DecryptedData): Effect.Effect<Cookie[], CookieCloudError> =>
	Effect.gen(function* () {
		for (const key in data.cookie_data) {
			const domainCookies = data.cookie_data[key];
			const wereadCookies = domainCookies
				.filter((item) => item.domain.endsWith("weread.qq.com"))
				.map((item) => ({ name: item.name, value: item.value }));

			if (wereadCookies.length > 0) {
				const hasWrVid = wereadCookies.some((c) => c.name === "wr_vid" && c.value);
				if (hasWrVid) {
					return wereadCookies;
				}
			}
		}

		return yield* new CookieCloudError({
			reason: "no_weread_cookies",
			message: "No WeRead cookies found in CookieCloud data",
		});
	});

export class CookieCloud extends Effect.Service<CookieCloud>()("CookieCloud", {
	succeed: {
		fetchCookies: (
			config: CookieCloudConfig,
		): Effect.Effect<Cookie[], CookieCloudError | NetworkError> =>
			Effect.gen(function* () {
				if (!config.serverUrl || !config.uuid || !config.password) {
					return yield* new CookieCloudError({
						reason: "config_missing",
						message: "CookieCloud configuration is incomplete",
					});
				}

				const url = `${config.serverUrl}/get/${config.uuid}`;

				const response = yield* Effect.tryPromise({
					try: () => fetch(url, { method: "GET" }),
					catch: () =>
						new NetworkError({
							url,
							message: "Failed to connect to CookieCloud server",
						}),
				});

				if (!response.ok) {
					return yield* new CookieCloudError({
						reason: "fetch_failed",
						message: `CookieCloud server returned status ${response.status}`,
					});
				}

				const json = yield* Effect.tryPromise({
					try: () => response.json() as Promise<CookieCloudResponse>,
					catch: () =>
						new CookieCloudError({
							reason: "fetch_failed",
							message: "Failed to parse CookieCloud response",
						}),
				});

				if (!json.encrypted) {
					return yield* new CookieCloudError({
						reason: "fetch_failed",
						message: "CookieCloud response missing encrypted data",
					});
				}

				const decrypted = yield* decryptCookieData(config.uuid, json.encrypted, config.password);

				return yield* extractWereadCookies(decrypted);
			}),
	},
	accessors: true,
}) {}

export const CookieCloudLive = CookieCloud.Default;
