/**
 * WeRead CLI - WeChat Reading notes and highlights CLI tool
 *
 * Usage:
 *   weread login              Login via QR code
 *   weread logout             Clear saved cookies
 *   weread whoami             Check login status
 *   weread list [--json]      List all notebooks
 *   weread get <bookId>       Get book notes
 */
import { Command } from "@effect/cli";
import { BunContext, BunRuntime } from "@effect/platform-bun";
import { Effect, Layer, Match } from "effect";
import type { ApiError, AuthError, CookieCloudError, NetworkError, StorageError } from "./domain/errors.js";
import {
	getCommand,
	listCommand,
	loginCommand,
	logoutCommand,
	shelfCommand,
	whoamiCommand,
} from "./commands/index.js";
import { AuthService } from "./services/AuthService.js";
import { CookieStore } from "./services/CookieStore.js";
import { WereadClient } from "./services/WereadClient.js";

const mainCommand = Command.make("weread").pipe(
	Command.withDescription("WeChat Reading CLI tool for fetching notes and highlights"),
	Command.withSubcommands([loginCommand, logoutCommand, whoamiCommand, listCommand, getCommand, shelfCommand]),
);

const cli = Command.run(mainCommand, {
	name: "weread",
	version: "0.1.0",
});

const ServicesLive = Layer.mergeAll(
	AuthService.Default,
	WereadClient.Default,
	CookieStore.Default,
);

type AppError = AuthError | ApiError | CookieCloudError | NetworkError | StorageError;

const formatAppError = Match.type<AppError>().pipe(
	Match.tag("AuthError", (e) => `Authentication error: ${e.message}`),
	Match.tag("ApiError", (e) => `API error (${e.endpoint}): ${e.message}`),
	Match.tag("CookieCloudError", (e) => `CookieCloud error: ${e.message}`),
	Match.tag("NetworkError", (e) => `Network error: ${e.message}`),
	Match.tag("StorageError", (e) => `Storage error (${e.operation} ${e.path}): ${e.message}`),
	Match.exhaustive,
);

cli(process.argv).pipe(
	Effect.catchTags({
		AuthError: (e) => {
			console.error(formatAppError(e));
			return Effect.fail(e);
		},
		ApiError: (e) => {
			console.error(formatAppError(e));
			return Effect.fail(e);
		},
		CookieCloudError: (e) => {
			console.error(formatAppError(e));
			return Effect.fail(e);
		},
		NetworkError: (e) => {
			console.error(formatAppError(e));
			return Effect.fail(e);
		},
		StorageError: (e) => {
			console.error(formatAppError(e));
			return Effect.fail(e);
		},
	}),
	Effect.provide(ServicesLive),
	Effect.provide(BunContext.layer),
	BunRuntime.runMain,
);
