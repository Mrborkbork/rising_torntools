import type { FFEstimate } from "@features/rising-shared/site";

/** 1,250,000,000 -> "1.25b". */
export function shortStats(total: number): string {
	if (total >= 1e12) return `${trim(total / 1e12)}t`;
	if (total >= 1e9) return `${trim(total / 1e9)}b`;
	if (total >= 1e6) return `${trim(total / 1e6)}m`;
	return `${Math.round(total / 1e3)}k`;
}

function trim(value: number): string {
	return String(Number(value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)));
}

/** What our own fights say about one player, in a line. */
export function ffLine(player: FFEstimate): string {
	const stats = `${player.kind === "atleast" ? "at least " : "about "}${shortStats(player.total)} battle stats`;
	const fair =
		player.fairFight === null
			? null
			: `Fair Fight ${player.fairFight.toFixed(2)} for you${player.kind === "atleast" && player.fairFight >= 3 ? " (capped)" : ""}`;
	const fights = `from ${player.samples} of our ${player.samples === 1 ? "fight" : "fights"}`;
	return ["The Rising", [stats, fair].filter(Boolean).join(" · "), fights].join(": ").replace(": from", " · from");
}
