/**
 * Error definitions for WeRead CLI using Effect's Data.TaggedError
 */
import { Data } from "effect";

export class AuthError extends Data.TaggedError("AuthError")<{
	readonly reason: "no_cookies" | "expired" | "invalid" | "login_failed" | "login_timeout";
	readonly message: string;
}> {}

export class ApiError extends Data.TaggedError("ApiError")<{
	readonly code: number;
	readonly message: string;
	readonly endpoint: string;
}> {}

export class CookieCloudError extends Data.TaggedError("CookieCloudError")<{
	readonly reason: "config_missing" | "fetch_failed" | "decrypt_failed" | "no_weread_cookies";
	readonly message: string;
}> {}

export class StorageError extends Data.TaggedError("StorageError")<{
	readonly operation: "read" | "write" | "delete";
	readonly path: string;
	readonly message: string;
}> {}

export class NetworkError extends Data.TaggedError("NetworkError")<{
	readonly url: string;
	readonly message: string;
}> {}
