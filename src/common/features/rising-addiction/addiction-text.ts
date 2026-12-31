import type { AddictionAdvice } from "@features/rising-shared/site";

/** The sidebar words, for example "Addiction (est): ~120 of 155". */
export function addictionText(a: AddictionAdvice): string {
	return `${Math.round(a.ap)} of ${a.risk}`;
}

export function addictionTitle(a: AddictionAdvice): string {
	if (a.level === "risk") return `Estimated at the education-kick level. Time alone brings you under in about ${a.daysToClear} day(s).`;
	return `Estimated from your drug counts. About ${a.xanaxLeft} more Xanax would reach the education-kick level (${a.risk}).`;
}
