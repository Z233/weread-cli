/**
 * logout command - Clears saved cookies
 */
import { Command } from "@effect/cli";
import { Console, Effect } from "effect";
import { AuthService } from "../services/AuthService.js";

export const logoutCommand = Command.make("logout", {}, () =>
	Effect.gen(function* () {
		const auth = yield* AuthService;
		yield* auth.logout();
		yield* Console.log("Logged out successfully. Local cookies cleared.");
	}),
).pipe(Command.withDescription("Logout and clear saved cookies"));
