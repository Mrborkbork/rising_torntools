import type { StockAdvice } from "@features/rising-shared/site";

const n = (x: number) => Math.round(x).toLocaleString("en-GB");

/** "Buy block 3 of TCT for $12,000,000: pays back in 240 days (152% a year)." */
export function buyLine(buy: StockAdvice["buys"][number]): string {
	return `${buy.acronym}, block ${buy.block}: $${n(buy.cost)} (pays $${n(buy.perDay)} a day, back in ${n(buy.payback)} days, ${buy.yearly}% a year)`;
}

export function holdingsLine(holdings: NonNullable<StockAdvice["holdings"]>): string {
	return `Your shares are worth $${n(holdings.worth)} and pay about $${n(holdings.perDay)} a day.`;
}
