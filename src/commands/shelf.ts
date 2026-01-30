/**
 * shelf command - List books from shelf (sorted by recent read time)
 */
import { Command, Options } from "@effect/cli";
import { Console, Effect, Option } from "effect";
import { AuthService } from "../services/AuthService.js";
import { WereadClient } from "../services/WereadClient.js";

const jsonOption = Options.boolean("json").pipe(
	Options.withDescription("Output as JSON"),
	Options.withDefault(false),
);

const limitOption = Options.integer("limit").pipe(
	Options.withAlias("n"),
	Options.withDescription("Limit number of books to show"),
	Options.optional,
);

export const shelfCommand = Command.make(
	"shelf",
	{ json: jsonOption, limit: limitOption },
	({ json, limit }) =>
		Effect.gen(function* () {
			const auth = yield* AuthService;
			const client = yield* WereadClient;

			const cookies = yield* auth.getCookies();
			const shelf = yield* client.getShelf(cookies);

			const allBooks = shelf.rawBooks || shelf.booksAndArchives || shelf.miniShelf || [];
			const limitValue = Option.getOrUndefined(limit);
			const books = limitValue ? allBooks.slice(0, limitValue) : allBooks;

			if (json) {
				yield* Console.log(JSON.stringify(books, null, 2));
				return;
			}

			if (books.length === 0) {
				yield* Console.log("No books on shelf.");
				return;
			}

			yield* Console.log(`Recent books (${books.length}):\n`);

			for (const book of books) {
				yield* Console.log(`  ${book.title}`);
				yield* Console.log(`    Author: ${book.author}`);
				yield* Console.log(`    ID: ${book.bookId}`);
				yield* Console.log("");
			}
		}),
).pipe(Command.withDescription("List books from shelf (sorted by recent read time)"));
