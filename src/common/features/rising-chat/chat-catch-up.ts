import { TO_MILLIS } from "@common/utilities/utilities";

/** Away for less than this, and nothing needs pointing out. */
const AWAY = TO_MILLIS.MINUTES * 10;
/** How long the line stays once they are back. */
const SHOWN = TO_MILLIS.MINUTES * 10;
/** Torn loads a new page for almost every click, so this is kept between pages, but not written every second. */
const SAVE_EVERY = TO_MILLIS.MINUTES * 2;

export interface CatchUp {
	/** The time of the newest message they have had in front of them. */
	read: number;
	/** When the chat was last in front of them. */
	active: number;
	/** Messages after this are new. 0 when there is nothing to point out. */
	mark: number;
	markedAt: number;
}

/** What to remember now that the chat is in front of them. The same object when nothing is worth saving. */
export function catchUp(before: CatchUp, newest: number, now: number): CatchUp {
	if (!newest) return before;

	const next = { ...before };
	if (before.active && now - before.active >= AWAY) {
		next.mark = newest > before.read ? before.read : 0;
		next.markedAt = now;
	} else if (before.mark && now - before.markedAt >= SHOWN) next.mark = 0;
	next.read = Math.max(before.read, newest);
	next.active = now;

	const same = next.read === before.read && next.mark === before.mark && now - before.active < SAVE_EVERY;
	return same ? before : next;
}

/** Which of the messages on the page is the first new one. -1 when it is further up than what is loaded. */
export function firstNew(times: (number | null)[], mark: number, atTop: boolean): number {
	if (!mark) return -1;
	const index = times.findIndex((time) => time !== null && time > mark);
	return index > 0 || (index === 0 && atTop) ? index : -1;
}
