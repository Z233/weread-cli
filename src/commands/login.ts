/**
 * login command - Opens browser for QR code login
 */
import { Command } from "@effect/cli";
import { Console, Effect } from "effect";
import { AuthService } from "../services/AuthService.js";

export const loginCommand = Command.make("login", {}, () =>
	Effect.gen(function* () {
		yield* Console.log("Opening browser for WeChat Reading login...");
		yield* Console.log("Please scan the QR code with your WeChat app.");

		const auth = yield* AuthService;
		const cookies = yield* auth.login();

		const userInfo = auth.getUserInfo(cookies);
		if (userInfo) {
			yield* Console.log(`\nLogin successful! Welcome, ${userInfo.name}`);
		} else {
			yield* Console.log("\nLogin successful! Cookies saved.");
		}
	}),
).pipe(Command.withDescription("Login to WeChat Reading via QR code"));
