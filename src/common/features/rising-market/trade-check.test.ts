import { describe, expect, test } from "bun:test";
import type { MarketDeal } from "@features/rising-shared/site";
import { checkDeal, dealSentence, readTradeLog } from "./trade-check";

const deal: MarketDeal = { offerId: 1, role: "pay", partner: "Seller", partnerId: 5, item: "Xanax", quantity: 3, price: 900, total: 2700, canComplete: false };

describe("readTradeLog", () => {
	test("adds items and money, ignores chat, takes away what is removed", () => {
		const contents = readTradeLog([
			"added 3x Xanax, 2x Feathery Hotel Coupon to the trade.",
			"added $2,700 to the trade.",
			"Seller says: added $9,999 to the trade",
			"removed 1x Xanax from the trade.",
			"something else",
		]);
		expect(contents).toEqual({ items: { xanax: 2, "feathery hotel coupon": 2 }, money: 2700 });
	});
});

describe("checkDeal", () => {
	test("is not there yet, matches, or differs", () => {
		expect(checkDeal(deal, { items: {}, money: 0 }).map((c) => c.ok)).toEqual([null, null]);
		expect(checkDeal(deal, { items: { xanax: 3 }, money: 2700 }).map((c) => c.ok)).toEqual([true, true]);
		const off = checkDeal(deal, { items: { xanax: 2 }, money: 2000 });
		expect(off.map((c) => c.ok)).toEqual([false, false]);
		expect(off[0].text).toContain("the deal says 3");
		expect(off[1].text).toContain("$2,000 is in the trade, but the deal says $2,700");
	});
});

describe("dealSentence", () => {
	test("says who pays and who sends", () => {
		expect(dealSentence(deal)).toBe("You pay Seller $2,700 for 3 × Xanax ($900 each).");
		expect(dealSentence({ ...deal, role: "send" })).toBe("You send Seller 3 × Xanax for $2,700 ($900 each).");
	});
});
