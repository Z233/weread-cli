/**
 * list command - List all notebooks/books with notes
 */
import { Command, Options } from "@effect/cli";
import { Console, Effect } from "effect";
import { AuthService } from "../services/AuthService.js";
import { WereadClient } from "../services/WereadClient.js";

const jsonOption = Options.boolean("json").pipe(
	Options.withDescription("Output as JSON"),
	Options.withDefault(false),
);

export const listCommand = Command.make("list", { json: jsonOption }, ({ json }) =>
	Effect.gen(function* () {
		const auth = yield* AuthService;
		const client = yield* WereadClient;

		const cookies = yield* auth.getCookies();
		const notebooks = yield* client.getNotebooks(cookies);

		if (json) {
			yield* Console.log(JSON.stringify(notebooks, null, 2));
		} else {
			if (notebooks.length === 0) {
				yield* Console.log("No notebooks found.");
				return;
			}

			yield* Console.log(`Found ${notebooks.length} books with notes:\n`);

			for (const entry of notebooks) {
				const book = entry.book;
				const marks = entry.bookmarkCount || 0;
				const reviews = entry.reviewCount || 0;

				yield* Console.log(`  ${book.title}`);
				yield* Console.log(`    Author: ${book.author}`);
				yield* Console.log(`    ID: ${book.bookId}`);
				yield* Console.log(`    Highlights: ${marks}, Reviews: ${reviews}`);
				yield* Console.log("");
			}
		}
	}),
).pipe(Command.withDescription("List all books with notes"));
