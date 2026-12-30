import { describe, expect, test } from "bun:test";
import { buyLine, holdingsLine } from "./stock-text";

describe("stock text", () => {
	test("buy line", () => {
		expect(buyLine({ acronym: "TCT", name: "x", block: 3, cost: 12000000, perDay: 50000, yearly: 152.1, payback: 240 })).toBe(
			"TCT, block 3: $12,000,000 (pays $50,000 a day, back in 240 days, 152.1% a year)",
		);
	});
	test("holdings line", () => {
		expect(holdingsLine({ worth: 5000000, perDay: 12345, rows: [] })).toBe("Your shares are worth $5,000,000 and pay about $12,345 a day.");
	});
});
