import type { MarketSummary } from "@features/rising-shared/site";

export interface MarketWatch {
	checkedAt: number;
	offers: number;
	/** Agreed deals this browser has already told you about. */
	deals: number[];
}

/** What is new since the last look. The first look only takes note, so old offers don't all ring at once. */
export function getMarketAlerts(
	watch: MarketWatch | undefined,
	summary: MarketSummary,
	now: number,
): { next: MarketWatch; alerts: { id: string; message: string }[] } {
	const seen = new Set([...(watch?.deals ?? []), ...summary.deals.map((d) => d.id)]);
	const next: MarketWatch = { checkedAt: now, offers: summary.offers, deals: [...seen].filter((id) => summary.deals.some((d) => d.id === id)) };
	if (!watch) return { next, alerts: [] };

	const alerts: { id: string; message: string }[] = [];
	if (summary.offers > watch.offers) {
		const more = summary.offers - watch.offers;
		alerts.push({
			id: `offers-${now}`,
			message: more === 1 ? "A new offer is waiting on your market listings." : `${more} new offers are waiting on your market listings.`,
		});
	}
	for (const deal of summary.deals.filter((d) => !watch.deals.includes(d.id))) alerts.push({ id: `deal-${deal.id}`, message: deal.text });
	return { next, alerts };
}
