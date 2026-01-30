/**
 * get command - Get book highlights and reviews
 */
import { Args, Command, Options } from "@effect/cli";
import { Console, Effect, Option } from "effect";
import { AuthService } from "../services/AuthService.js";
import { WereadClient } from "../services/WereadClient.js";

const parseDate = (dateStr: string): number | undefined => {
	const now = new Date();
	const startOfDay = (d: Date) =>
		new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 1000;

	switch (dateStr.toLowerCase()) {
		case "today":
			return startOfDay(now);
		case "yesterday":
			return startOfDay(new Date(now.getTime() - 86400000));
		default: {
			const parsed = Date.parse(dateStr);
			return Number.isNaN(parsed) ? undefined : parsed / 1000;
		}
	}
};

const bookIdArg = Args.text({ name: "bookId" }).pipe(
	Args.withDescription("The book ID to fetch notes for"),
);

const jsonOption = Options.boolean("json").pipe(
	Options.withDescription("Output as JSON"),
	Options.withDefault(false),
);

const highlightsOnlyOption = Options.boolean("highlights").pipe(
	Options.withAlias("H"),
	Options.withDescription("Only show highlights"),
	Options.withDefault(false),
);

const reviewsOnlyOption = Options.boolean("reviews").pipe(
	Options.withAlias("R"),
	Options.withDescription("Only show reviews"),
	Options.withDefault(false),
);

const sinceOption = Options.text("since").pipe(
	Options.withAlias("s"),
	Options.withDescription("Only show notes created after this date (today, yesterday, or YYYY-MM-DD)"),
	Options.optional,
);

export const getCommand = Command.make(
	"get",
	{
		bookId: bookIdArg,
		json: jsonOption,
		highlights: highlightsOnlyOption,
		reviews: reviewsOnlyOption,
		since: sinceOption,
	},
	({ bookId, json, highlights: highlightsOnly, reviews: reviewsOnly, since }) =>
		Effect.gen(function* () {
			const auth = yield* AuthService;
			const client = yield* WereadClient;

			const cookies = yield* auth.getCookies();

			// Fetch data in parallel
			const [highlightData, reviewData, bookDetail] = yield* Effect.all(
				[
					client.getHighlights(bookId, cookies),
					client.getReviews(bookId, cookies),
					client.getBookDetail(bookId, cookies),
				],
				{ concurrency: 3 },
			);

			const sinceValue = Option.getOrUndefined(since);
			const sinceTimestamp = sinceValue ? parseDate(sinceValue) : undefined;

			let highlights = highlightData.updated || [];
			let reviews = reviewData.reviews || [];

			if (sinceTimestamp) {
				highlights = highlights.filter((h) => h.createTime >= sinceTimestamp);
				reviews = reviews.filter((r) => r.review.createTime >= sinceTimestamp);
			}

			if (json) {
				const output: Record<string, unknown> = { book: bookDetail };
				if (!reviewsOnly) {
					output.highlights = highlights;
					output.chapters = highlightData.chapters;
				}
				if (!highlightsOnly) {
					output.reviews = reviews;
				}
				yield* Console.log(JSON.stringify(output, null, 2));
				return;
			}

			// Text output
			yield* Console.log(`\n${bookDetail.title}`);
			yield* Console.log(`Author: ${bookDetail.author}`);
			if (bookDetail.category) {
				yield* Console.log(`Category: ${bookDetail.category}`);
			}
			yield* Console.log("");

			// Show highlights
			if (!reviewsOnly) {
				yield* Console.log(`--- Highlights (${highlights.length}) ---\n`);

				// Group by chapter
				const chapterMap = new Map(
					(highlightData.chapters || []).map((c) => [c.chapterUid, c.title]),
				);

				let currentChapter = -1;
				for (const h of highlights) {
					if (h.chapterUid !== currentChapter) {
						currentChapter = h.chapterUid;
						const chapterTitle =
							chapterMap.get(currentChapter) || h.chapterName || "Unknown Chapter";
						yield* Console.log(`\n## ${chapterTitle}\n`);
					}
					yield* Console.log(`> ${h.markText}`);
					yield* Console.log("");
				}
			}

			// Show reviews
			if (!highlightsOnly) {
				yield* Console.log(`\n--- Reviews (${reviews.length}) ---\n`);

				for (const r of reviews) {
					const review = r.review;
					if (review.abstract) {
						yield* Console.log(`> ${review.abstract}`);
					}
					yield* Console.log(`  ${review.content}`);
					yield* Console.log("");
				}
			}
		}),
).pipe(Command.withDescription("Get book highlights and reviews"));
