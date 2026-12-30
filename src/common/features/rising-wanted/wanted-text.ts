import type { WantedPlayer } from "@features/rising-shared/site";

/** One line for the flag: "Banned from The Rising: Took from the armory. Owes $1,500,000." */
export function wantedLine(player: WantedPlayer): string {
	const what =
		player.severity === "warned"
			? "On the faction's watch list"
			: player.severity === "never"
				? "Banned from The Rising for good"
				: "Banned from The Rising";
	return `${what}: ${player.reason}.${player.owed ? ` Owes ${player.owed}.` : ""}`;
}
