import type { StandingSummary } from "@features/rising-shared/site";

const n = (x: number) => Math.round(x).toLocaleString("en-GB");

/** The season line: "Winter: 4th of 31, 1,240 points, Gold. 380 to Platinum, 12 days left." */
export function seasonLine(season: NonNullable<StandingSummary["season"]>): string {
	if (season.state === "upcoming") return `${season.name} hasn't started yet.`;
	const place = season.rank ? `${ordinal(season.rank)} of ${season.of}` : "not placed yet";
	const parts = [`${season.name}: ${place}, ${n(season.points)} points`];
	if (season.tier) parts[0] += `, ${season.tier}`;
	if (season.state === "ended") return `${parts[0]}. Season over.`;
	if (season.next) parts.push(`${n(season.toNext)} to ${season.next}`);
	parts.push(`${season.daysLeft} ${season.daysLeft === 1 ? "day" : "days"} left`);
	return `${parts[0]}. ${parts.slice(1).join(", ")}.`;
}

export function ordinal(x: number): string {
	const rest = x % 100;
	if (rest >= 11 && rest <= 13) return `${x}th`;
	return `${x}${["th", "st", "nd", "rd"][x % 10 > 3 ? 0 : x % 10]}`;
}

/** How many standards are off track, for a quick tone. */
export function standardsTone(standards: StandingSummary["standards"]): "good" | "warn" | "quiet" {
	if (!standards.length) return "quiet";
	return standards.some((s) => s.state === "behind") ? "warn" : "good";
}
