import type { LiveState } from "@features/rising-shared/site";

export interface LiveRow {
	id: "chain" | "war";
	label: string;
	value: string;
	href: string;
	urgent: boolean;
}

/** Torn can take this long to show a hit made in the last seconds of a chain. */
const CHAIN_GRACE = 45;
const URGENT_BELOW = 90;

const number = (value: number) => value.toLocaleString("en-GB");
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function until(milliseconds: number) {
	const minutes = Math.max(0, Math.round(milliseconds / 60_000));
	return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function isChainRunning(state: LiveState, now: number): boolean {
	const chain = state.chain;
	if (!chain || chain.hits === null || chain.timeout === null || !chain.checkedAt) return false;

	return Date.parse(chain.checkedAt) + (chain.timeout + CHAIN_GRACE) * 1000 > now;
}

export function getLiveRows(state: LiveState, now: number): LiveRow[] {
	const rows: LiveRow[] = [];

	const { chain, war } = state;
	if (chain && isChainRunning(state, now)) {
		const left = Math.max(0, chain.timeout! - Math.floor((now - Date.parse(chain.checkedAt!)) / 1000));

		rows.push({
			id: "chain",
			label: `Chain ${number(chain.hits!)}${chain.maxLength ? ` / ${number(chain.maxLength)}` : ""}`,
			value: clock(left),
			href: "/chains",
			urgent: left <= URGENT_BELOW,
		});
	} else if (chain?.hits === null && chain.startsAt) {
		const wait = Date.parse(chain.startsAt) - now;

		rows.push({ id: "chain", label: chain.title, value: wait > 0 ? `in ${until(wait)}` : "starting", href: "/chains", urgent: false });
	}

	if (war) {
		const wait = Date.parse(war.startsAt) - now;
		const score = `${number(war.ours)} – ${number(war.theirs)}${war.target ? ` of ${number(war.target)}` : ""}`;

		rows.push({ id: "war", label: `War vs ${war.enemy}`, value: wait > 0 ? `in ${until(wait)}` : score, href: "/war", urgent: false });
	}

	return rows;
}
