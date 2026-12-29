import { describe, expect, test } from "bun:test";
import { ffLine, shortStats } from "./ff-line";

describe("shortStats", () => {
	test("shortens big numbers", () => {
		expect(shortStats(1_250_000_000)).toBe("1.25b");
		expect(shortStats(375_000_000)).toBe("375m");
		expect(shortStats(12_400_000_000)).toBe("12.4b");
		expect(shortStats(2_100_000_000_000)).toBe("2.1t");
		expect(shortStats(250_000)).toBe("250k");
	});
});

describe("ffLine", () => {
	test("says what our fights show and the Fair Fight for the viewer", () => {
		expect(ffLine({ id: 1, total: 375_000_000, kind: "estimate", samples: 2, fairFight: 1.5, updated: 0 })).toBe(
			"The Rising: about 375m battle stats · Fair Fight 1.50 for you · from 2 of our fights",
		);
	});
	test("says at least when every hit was capped, and copes with no stats of your own", () => {
		expect(ffLine({ id: 1, total: 1_500_000_000, kind: "atleast", samples: 1, fairFight: null, updated: 0 })).toBe(
			"The Rising: at least 1.5b battle stats · from 1 of our fight",
		);
	});
});
