/**
 * whoami command - Check login status
 */
import { Command } from "@effect/cli";
import { Console, Effect } from "effect";
import { AuthService } from "../services/AuthService.js";

export const whoamiCommand = Command.make("whoami", {}, () =>
	Effect.gen(function* () {
		const auth = yield* AuthService;
		const cookies = yield* auth.getCookies();
		const userInfo = auth.getUserInfo(cookies);

		if (userInfo) {
			yield* Console.log(`Logged in as: ${userInfo.name}`);
			yield* Console.log(`VID: ${userInfo.vid}`);
		} else {
			yield* Console.log("Logged in (but user info not available in cookies)");
		}
	}),
).pipe(Command.withDescription("Show current login status"));
