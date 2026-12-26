import { describe, expect, test } from "bun:test";
import { flightAdvice, tornClock } from "./flight-advice";

const NOW = Date.UTC(2026, 11, 26, 14, 0);
const MINUTE = 60_000;
const crime = (minutes: number, open = 0) => ({ crime: "Blast", readyAt: new Date(NOW + minutes * MINUTE).toISOString(), open });

describe("flying before a crime", () => {
	test("warns when the way there and back is too long", () => {
		expect(flightAdvice(crime(280), 150 * MINUTE, NOW)).toEqual({
			level: "late",
			text: "Don't fly. Your crime, Blast, is ready at 18:40 TCT and you'd be back at 19:00 TCT at the earliest. The whole team would have to wait for you.",
		});
		expect(flightAdvice(crime(-5), 26 * MINUTE, NOW)?.level).toBe("late");
	});
	test("says so when it only just fits", () => {
		expect(flightAdvice(crime(300), 150 * MINUTE, NOW)?.level).toBe("close");
		expect(flightAdvice(crime(359), 150 * MINUTE, NOW)?.text).toContain("Take off by 14:59 TCT at the latest");
	});
	test("gives the latest take-off when there is time, and nothing for a far-off crime", () => {
		expect(flightAdvice(crime(360), 150 * MINUTE, NOW)).toEqual({
			level: "fine",
			text: "Your crime, Blast, is ready at 20:00 TCT. For this flight, take off by 15:00 TCT at the latest.",
		});
		expect(flightAdvice(crime(60 * 48), 150 * MINUTE, NOW)).toBeNull();
		expect(flightAdvice({ crime: "Blast", readyAt: null, open: 0 }, MINUTE, NOW)).toBeNull();
	});
	test("doesn't promise a time while slots are open", () => {
		expect(flightAdvice(crime(280, 1), 150 * MINUTE, NOW)?.text).toContain("could be ready at");
	});
	test("names the day when it isn't today", () => {
		expect(tornClock(Date.UTC(2026, 11, 27, 0, 5), NOW)).toBe("00:05 TCT tomorrow");
		expect(tornClock(Date.UTC(2026, 11, 28, 9, 30), NOW)).toBe("09:30 TCT on 28/12");
	});
});
