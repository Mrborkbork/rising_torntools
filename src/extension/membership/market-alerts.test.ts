import { describe, expect, test } from "bun:test";
import { getMarketAlerts } from "./market-alerts";

const deal = { id: 7, text: "Deal agreed: pay Seller $2,700 for 3 × Xanax" };

describe("getMarketAlerts", () => {
	test("the first look only takes note", () => {
		expect(getMarketAlerts(undefined, { offers: 2, deals: [deal] }, 1)).toEqual({ next: { checkedAt: 1, offers: 2, deals: [7] }, alerts: [] });
	});
	test("tells you about new offers and new deals once", () => {
		const watch = { checkedAt: 1, offers: 1, deals: [] };
		const first = getMarketAlerts(watch, { offers: 3, deals: [deal] }, 2);
		expect(first.alerts).toEqual([
			{ id: "offers-2", message: "2 new offers are waiting on your market listings." },
			{ id: "deal-7", message: deal.text },
		]);
		expect(getMarketAlerts(first.next, { offers: 3, deals: [deal] }, 3).alerts).toEqual([]);
	});
	test("an offer being answered is not news", () => {
		expect(getMarketAlerts({ checkedAt: 1, offers: 3, deals: [] }, { offers: 1, deals: [] }, 2).alerts).toEqual([]);
	});
});
