import type { MarketDeal } from "@features/rising-shared/site";

export interface TradeContents {
	/** Item name (lower case) to how many are in the trade. */
	items: Record<string, number>;
	money: number;
}

const money = (n: number) => `$${n.toLocaleString("en-GB")}`;

/** What is in a trade, from the text of its log lines ("added 3x Xanax to the trade", "added $5,000 to the trade", "removed ..."). Chat lines are ignored. */
export function readTradeLog(lines: string[]): TradeContents {
	const contents: TradeContents = { items: {}, money: 0 };
	for (const line of lines) {
		if (line.includes("says:")) continue;
		const match = line.match(/\b(added|removed)\b\s+(.*?)\s+(?:to|from) the trade/i);
		if (!match) continue;
		const sign = match[1].toLowerCase() === "added" ? 1 : -1;
		const what = match[2];
		if (what.includes("$")) {
			const amount = what.match(/\$([\d,]+)/);
			if (amount) contents.money += sign * parseInt(amount[1].replaceAll(",", ""), 10);
			continue;
		}
		for (const entry of what.split(",")) {
			const item = entry.trim().match(/^(\d[\d,]*)x\s+(.+?)\.?$/);
			if (!item) continue;
			const name = item[2].trim().toLowerCase();
			contents.items[name] = Math.max(0, (contents.items[name] ?? 0) + sign * parseInt(item[1].replaceAll(",", ""), 10));
		}
	}
	contents.money = Math.max(0, contents.money);
	return contents;
}

export interface DealCheck {
	/** True when it matches, false when it differs, null when it is not in the trade yet. */
	ok: boolean | null;
	text: string;
}

/** Compares the trade with the deal: the items and the money, whichever side added them. */
export function checkDeal(deal: MarketDeal, contents: TradeContents): DealCheck[] {
	const have = contents.items[deal.item.toLowerCase()] ?? 0;
	const what = `${deal.quantity.toLocaleString("en-GB")} × ${deal.item}`;
	const items: DealCheck =
		have === 0
			? { ok: null, text: `${what} is not in the trade yet` }
			: have === deal.quantity
				? { ok: true, text: `${what} is in the trade` }
				: {
						ok: false,
						text: `${have.toLocaleString("en-GB")} × ${deal.item} is in the trade, but the deal says ${deal.quantity.toLocaleString("en-GB")}`,
					};
	const cash: DealCheck =
		contents.money === 0
			? { ok: null, text: `${money(deal.total)} is not in the trade yet` }
			: contents.money === deal.total
				? { ok: true, text: `${money(deal.total)} is in the trade` }
				: { ok: false, text: `${money(contents.money)} is in the trade, but the deal says ${money(deal.total)}` };
	return [items, cash];
}

export function dealSentence(deal: MarketDeal): string {
	const what = `${deal.quantity.toLocaleString("en-GB")} × ${deal.item}`;
	return deal.role === "pay"
		? `You pay ${deal.partner} ${money(deal.total)} for ${what} (${money(deal.price)} each).`
		: `You send ${deal.partner} ${what} for ${money(deal.total)} (${money(deal.price)} each).`;
}
