import type { MarketListing } from "@features/rising-shared/site";

export function listingText(l: MarketListing): { text: string; tone: "good" | "bad" | null } {
	const who = l.mine ? "You" : l.seller;
	const price = l.price === null ? "open to offers" : `at $${l.price.toLocaleString("en-GB")} each`;
	const versus = l.vs === null || l.vs === 0 ? "" : ` (${Math.abs(l.vs)}% ${l.vs < 0 ? "under" : "over"} market)`;
	const text = `${who} ${l.kind === "sell" ? (l.mine ? "sell" : "sells") : l.mine ? "want" : "wants"} ${l.quantity.toLocaleString("en-GB")} ${price}${versus}`;
	// A seller under market is good for someone buying; a buyer over market is good for someone selling.
	const good = l.vs !== null && (l.kind === "sell" ? l.vs < 0 : l.vs > 0);
	const bad = l.vs !== null && (l.kind === "sell" ? l.vs > 0 : l.vs < 0);
	return { text, tone: good ? "good" : bad ? "bad" : null };
}
