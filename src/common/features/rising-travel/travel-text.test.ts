import { describe, expect, test } from "bun:test";
import { tripLine } from "./travel-text";

describe("travel text", () => {
	test("trip line", () => {
		expect(
			tripLine({
				country: "uni",
				place: "United Kingdom",
				lead: "Xanax",
				items: 15,
				profit: 1_200_000,
				perHour: 620_000,
				roundTripMinutes: 298,
				stock: 40,
				note: null,
			}),
		).toBe("United Kingdom: 15 items, mostly Xanax. $1.20M a trip, $620K an hour (4h 58m round trip).");
	});
	test("small amounts", () => {
		expect(
			tripLine({ country: "mex", place: "Mexico", lead: "Dahlia", items: 10, profit: 800, perHour: 500, roundTripMinutes: 36, stock: 3, note: null }),
		).toContain("$800 a trip, $500 an hour (0h 36m");
	});
});
