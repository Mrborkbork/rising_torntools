import { describe, expect, test } from "bun:test";
import { countdown, eventTime, tornDay } from "./event-times";

const NOW = Date.UTC(2026, 11, 27, 12);
const MINUTE = 60_000;
const at = (minutes: number) => new Date(NOW + minutes * MINUTE).toISOString();

describe("what's coming up", () => {
	test("counts down in the two biggest units", () => {
		expect([0.2, 45, 60, 200, 1440, 60 * 53].map((minutes) => countdown(minutes * MINUTE))).toEqual(["1m", "45m", "1h", "3h 20m", "1d", "2d 5h"]);
	});
	test("writes the day in Torn's time", () => {
		expect(tornDay(NOW + 60 * MINUTE, NOW)).toBe("today 13:00 TCT");
		expect(tornDay(NOW + 13 * 60 * MINUTE, NOW)).toBe("Mon 01:00 TCT");
		expect(tornDay(NOW + 8 * 1440 * MINUTE, NOW)).toBe("4/1 12:00 TCT");
	});
	test("tells what is on, close or later", () => {
		expect(eventTime({ kind: "chain", start: at(200), end: at(500) }, NOW)).toEqual({ state: "later", text: "in 3h 20m, today 15:20 TCT" });
		expect(eventTime({ kind: "chain", start: at(60), end: at(500) }, NOW)?.state).toBe("soon");
		expect(eventTime({ kind: "torn", start: at(-60), end: at(90) }, NOW)).toEqual({ state: "now", text: "On now, 1h 30m left" });
		expect(eventTime({ kind: "war", start: at(-60), end: null }, NOW)?.text).toBe("On now");
		expect(eventTime({ kind: "crime", start: at(-60), end: null }, NOW)?.text).toBe("Ready now");
	});
	test("lets go of what is over", () => {
		expect(eventTime({ kind: "chain", start: at(-60), end: at(-1) }, NOW)).toBeNull();
		expect(eventTime({ kind: "raffle", start: at(-1), end: null }, NOW)).toBeNull();
	});
});
