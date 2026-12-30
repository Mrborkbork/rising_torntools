import { describe, expect, test } from "bun:test";
import { listingText } from "./listing-text";

const base = { id: 1, seller: "Jason", sellerId: 2, quantity: 3, mine: false } as const;

describe("listingText", () => {
	test("says what is sold, at what price and how that sits against the market", () => {
		expect(listingText({ ...base, kind: "sell", price: 900, vs: -10 })).toEqual({ text: "Jason sells 3 at $900 each (10% under market)", tone: "good" });
		expect(listingText({ ...base, kind: "buy", price: 1200, vs: 20 })).toEqual({ text: "Jason wants 3 at $1,200 each (20% over market)", tone: "good" });
		expect(listingText({ ...base, kind: "sell", price: null, vs: null })).toEqual({ text: "Jason sells 3 open to offers", tone: null });
	});
	test("speaks of your own listing as you", () => {
		expect(listingText({ ...base, kind: "sell", price: 900, vs: 0, mine: true }).text).toBe("You sell 3 at $900 each");
	});
});
