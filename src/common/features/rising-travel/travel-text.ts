import type { TravelAdvice } from "@features/rising-shared/site";

const n = (x: number) => Math.round(x).toLocaleString("en-GB");
const short = (x: number) => (x >= 1e6 ? `$${(x / 1e6).toFixed(x >= 1e7 ? 1 : 2)}M` : x >= 1e3 ? `$${(x / 1e3).toFixed(0)}K` : `$${n(x)}`);
const hours = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;

/** "United Kingdom: 15 x Xanax, $1.2M a trip, $620K an hour (4h 58m round trip)" */
export function tripLine(t: TravelAdvice["trips"][number]): string {
	return `${t.place}: ${t.items} items, mostly ${t.lead}. ${short(t.profit)} a trip, ${short(t.perHour)} an hour (${hours(t.roundTripMinutes)} round trip).`;
}
