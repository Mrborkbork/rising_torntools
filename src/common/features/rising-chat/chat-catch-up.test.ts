import { describe, expect, test } from "bun:test";
import { catchUp, firstNew } from "./chat-catch-up";

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 26, 12);
const never = { read: 0, active: 0, mark: 0, markedAt: 0 };

describe("what's new since you left", () => {
	test("points nothing out the first time, or after a short break", () => {
		const first = catchUp(never, NOW - MINUTE, NOW);
		expect(first).toMatchObject({ read: NOW - MINUTE, active: NOW, mark: 0 });
		expect(catchUp(first, NOW + MINUTE, NOW + 9 * MINUTE).mark).toBe(0);
	});
	test("marks where they stopped, keeps it over the next pages, then lets it go", () => {
		const left = { read: NOW - MINUTE, active: NOW, mark: 0, markedAt: 0 };
		const back = catchUp(left, NOW + 30 * MINUTE, NOW + 60 * MINUTE);
		expect(back.mark).toBe(NOW - MINUTE);
		expect(catchUp(back, NOW + 61 * MINUTE, NOW + 62 * MINUTE).mark).toBe(NOW - MINUTE);
		const later = [63, 66, 69].reduce((state, minute) => catchUp(state, NOW + 61 * MINUTE, NOW + minute * MINUTE), back);
		expect(catchUp(later, NOW + 61 * MINUTE, NOW + 71 * MINUTE).mark).toBe(0);
	});
	test("says nothing when nobody has spoken", () => {
		expect(catchUp({ read: NOW - MINUTE, active: NOW, mark: 0, markedAt: 0 }, NOW - MINUTE, NOW + 60 * MINUTE).mark).toBe(0);
	});
	test("only asks to be saved when it matters", () => {
		const state = { read: NOW, active: NOW, mark: 0, markedAt: 0 };
		expect(catchUp(state, NOW, NOW + MINUTE)).toBe(state);
		expect(catchUp(state, 0, NOW + 60 * MINUTE)).toBe(state);
	});
	test("finds the first new message, and never guesses when it isn't loaded", () => {
		expect(firstNew([1, 2, 3, 4], 2, false)).toBe(2);
		expect(firstNew([3, 4], 2, false)).toBe(-1);
		expect(firstNew([3, 4], 2, true)).toBe(0);
		expect(firstNew([1, 2], 2, true)).toBe(-1);
		expect(firstNew([null, 3], 0, true)).toBe(-1);
	});
});
