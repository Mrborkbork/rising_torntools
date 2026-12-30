import { describe, expect, test } from "bun:test";
import { ordinal, seasonLine, standardsTone } from "./standing-text";

const season = { name: "Winter", state: "active", rank: 4, of: 31, points: 1240, tier: "Gold", next: "Platinum", toNext: 380, daysLeft: 12, projected: null };

describe("standing text", () => {
	test("ordinal", () => {
		expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 112].map(ordinal)).toEqual([
			"1st",
			"2nd",
			"3rd",
			"4th",
			"11th",
			"12th",
			"13th",
			"21st",
			"22nd",
			"101st",
			"112th",
		]);
	});
	test("season line", () => {
		expect(seasonLine(season)).toBe("Winter: 4th of 31, 1,240 points, Gold. 380 to Platinum, 12 days left.");
		expect(seasonLine({ ...season, state: "ended", daysLeft: 0 })).toBe("Winter: 4th of 31, 1,240 points, Gold. Season over.");
		expect(seasonLine({ ...season, state: "upcoming" })).toBe("Winter hasn't started yet.");
		expect(seasonLine({ ...season, rank: null, tier: null, next: null, daysLeft: 1 })).toBe("Winter: not placed yet, 1,240 points. 1 day left.");
	});
	test("tone", () => {
		expect(standardsTone([])).toBe("quiet");
		expect(standardsTone([{ label: "a", detail: "", state: "on_track", stateText: "" }])).toBe("good");
		expect(standardsTone([{ label: "a", detail: "", state: "behind", stateText: "" }])).toBe("warn");
	});
});
