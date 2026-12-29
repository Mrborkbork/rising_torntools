import type { FFEstimate } from "@features/rising-shared/site";

/** 1,250,000,000 -> "1.25b". */
export function shortStats(total: number): string {
	if (total >= 1e12) return `${trim(total / 1e12)}t`;
	if (total >= 1e9) return `${trim(total / 1e9)}b`;
	if (total >= 1e6) return `${trim(total / 1e6)}m`;
	return `${Math.round(total / 1e3)}k`;
}

/** 63245 -> "63.2k". Battle score is a much smaller number than total stats. */
export function shortScore(score: number): string {
	if (score >= 1e6) return `${trim(score / 1e6)}m`;
	if (score >= 1e3) return `${trim(score / 1e3)}k`;
	return String(Math.round(score));
}

function trim(value: number): string {
	return String(Number(value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)));
}

/** "2026-12-03" -> "3 Dec 2026". */
function spyDate(day: string): string {
	const [y, m, d] = day.split("-").map(Number);
	if (!y || !m || !d) return day;
	return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** What the faction site knows about one player, in a line: a recent spy, our own fights, or the site's guess. */
export function ffLine(player: FFEstimate): string {
	const score = typeof player.score === "number" && player.score > 0 ? player.score : null;
	const fairFight = (approx: boolean, capped: boolean) =>
		player.fairFight === null
			? null
			: `Fair Fight ${approx ? "~" : ""}${player.fairFight.toFixed(2)} for you${capped && player.fairFight >= 3 ? " (capped)" : ""}`;

	if (player.kind === "spy") {
		const stats = `spy report: ${shortStats(player.total)} battle stats${score ? ` (score ${shortScore(score)})` : ""}`;
		return ["The Rising", [stats, fairFight(false, false), player.spiedOn ? `spied ${spyDate(player.spiedOn)}` : null].filter(Boolean).join(" · ")].join(
			": ",
		);
	}
	if (player.kind === "model") {
		const off = player.typical && player.typical > 1 ? `, typically off by ×${player.typical.toFixed(1)}` : "";
		const stats = `a guess of ${shortStats(player.total)}+ battle stats${score ? ` (score ~${shortScore(score)}${off})` : ""}`;
		return ["The Rising", [stats, fairFight(true, false)].filter(Boolean).join(" · ")].join(": ");
	}
	const stats = `${player.kind === "atleast" ? "at least " : "about "}${shortStats(player.total)} battle stats${score ? ` (score ${shortScore(score)})` : ""}`;
	const fights = `from ${player.samples} of our ${player.samples === 1 ? "fight" : "fights"}`;
	return ["The Rising", [stats, fairFight(false, player.kind === "atleast")].filter(Boolean).join(" · "), fights].join(": ").replace(": from", " · from");
}

/** The hover text that explains where the line comes from. */
export function ffExplanation(player: FFEstimate): string {
	if (player.kind === "spy") return "From a spy report our leadership saved. Spies go out of date as the player trains.";
	if (player.kind === "model")
		return "The faction site's guess from this player's public numbers (Xanax, refills, age and so on), learned from players whose stats we know. It is the least their total could be if their stats were evenly spread, so treat it as a rough guide.";
	return "Worked out from the Fair Fight Torn recorded on our own wins against them. Only players we have beaten show up.";
}

/** The short form for a row in a list: "The Rising guess: 800m+ (score ~63.2k) · FF ~2.1". */
export function ffInline(player: FFEstimate): string {
	const score = typeof player.score === "number" && player.score > 0 ? player.score : null;
	const ff = player.fairFight === null ? "" : ` · FF ${player.kind === "model" ? "~" : ""}${player.fairFight.toFixed(1)}`;
	const withScore = score ? ` (score ${player.kind === "model" ? "~" : ""}${shortScore(score)})` : "";
	if (player.kind === "spy") return `The Rising spy: ${shortStats(player.total)}${withScore}${ff}`;
	if (player.kind === "model") return `The Rising guess: ${shortStats(player.total)}+${withScore}${ff}`;
	return `The Rising: ${player.kind === "atleast" ? "at least " : ""}${shortStats(player.total)}${withScore}${ff}`;
}

/**
 * Can the viewer beat this player? "easy" when even the worst case of our guess is well below the viewer's score,
 * "hard" when even the best case is above it, "close" otherwise. A score worked out from fights is only a minimum, so it can never be "easy".
 */
export function ffOutlook(player: FFEstimate): "easy" | "close" | "hard" | null {
	if (typeof player.score !== "number" || !player.mine || player.mine <= 0) return null;
	const ratio = player.score / player.mine;
	const spread = player.kind === "model" ? Math.max(1, player.typical ?? 1.7) : 1;
	if (player.kind === "atleast" || player.kind === "estimate") return ratio > 1 ? "hard" : "close";
	if (ratio / spread > 1) return "hard";
	if (ratio * spread < 0.85) return "easy";
	return "close";
}

/** A small tag to sit on a player's name banner: just the battle score, coloured by whether you can beat them. */
export function ffBadge(player: FFEstimate): { text: string; title: string; kind: "easy" | "close" | "hard" | "none" } | null {
	if (typeof player.score !== "number" || player.score <= 0) return null;
	const mark = player.kind === "model" ? "~" : player.kind === "atleast" || player.kind === "estimate" ? "≥" : "";
	const outlook = ffOutlook(player);
	const words =
		outlook === "easy"
			? "You should beat them."
			: outlook === "hard"
				? "They are likely stronger than you."
				: outlook === "close"
					? "Too close to call."
					: "";
	return {
		text: `${mark}${shortScore(player.score)}`,
		title: `${ffInline(player)}. Battle score ${mark}${shortScore(player.score)}. ${words}`.trim(),
		kind: outlook ?? "none",
	};
}
