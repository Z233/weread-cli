export interface Cookie {
	name: string;
	value: string;
}

export interface NotebookEntry {
	bookId: string;
	book: {
		bookId: string;
		title: string;
		author: string;
		cover: string;
		version: number;
		format: string;
		type: number;
		soldout: number;
		bookStatus: number;
	};
	sort: number;
	bookmarkCount: number;
	reviewCount: number;
}

export interface Highlight {
	bookmarkId: string;
	bookId: string;
	bookVersion: number;
	chapterName: string;
	chapterUid: number;
	colorStyle: number;
	contextAbstract: string;
	markText: string;
	range: string;
	style: number;
	type: number;
	createTime: number;
	refMpReviewId?: string;
}

export interface Chapter {
	bookId: string;
	chapterUid: number;
	chapterIdx: number;
	title: string;
}

export interface HighlightResponse {
	synckey: number;
	updated: Highlight[];
	removed: unknown[];
	chapters: Chapter[];
	book: {
		bookId: string;
		version: number;
		format: string;
		soldout: number;
		bookStatus: number;
		cover: string;
		title: string;
		author: string;
	};
}

export interface Review {
	reviewId: string;
	review: {
		abstract: string;
		bookId: string;
		bookVersion: number;
		chapterName: string;
		chapterUid: number;
		content: string;
		contextAbstract: string;
		htmlContent: string;
		isPrivate: number;
		range: string;
		createTime: number;
		title: string;
		type: number;
		reviewId: string;
		userVid: number;
		chapterIdx: number;
		chapterTitle: string;
	};
}

export interface ReviewResponse {
	synckey: number;
	totalCount: number;
	reviews: Review[];
	removed: unknown[];
	hasMore: number;
}

export interface BookDetail {
	bookId: string;
	title: string;
	author: string;
	cover: string;
	version: number;
	format: string;
	type: number;
	intro: string;
	category?: string;
	isbn?: string;
	publisher?: string;
	publishTime?: string;
	totalWords?: number;
}

export interface BookProgress {
	bookId: string;
	book: {
		readingTime: number;
		progress: number;
		finishTime: number;
	};
}

export interface CookieCloudConfig {
	serverUrl: string;
	uuid: string;
	password: string;
}

export interface UserInfo {
	name?: string;
	vid: string;
	avatar?: string;
}

export interface ShelfItem {
	bookId: string;
	title: string;
	author: string;
	cover: string;
	idx?: number;
	role?: string;
}

export interface ShelfResponse {
	miniShelf: ShelfItem[];
	rawBooks: ShelfItem[];
	booksAndArchives: ShelfItem[];
	archive: Array<{
		archiveId: number;
		name: string;
		allBooks: ShelfItem[];
	}>;
}
