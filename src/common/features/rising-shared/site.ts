/** What the Rising tools know about the faction site, whether they run in the browser extension or in Torn PDA. */
export const RISING_SITE = "https://web-production-91e0d.up.railway.app";
export const RISING_FACTION_ID = "54645";

export type SitePath =
	| "live"
	| "needs"
	| "next"
	| "bank"
	| "desk"
	| "desk/waiting"
	| "revive"
	| "crime"
	| "attention"
	| "roster"
	| "events"
	| "problem"
	| `member?id=${number}`
	| `ff?ids=${string}&v=2`;
export type SiteAnswer<T> = { ok: true; data: T } | { ok: false; error: string };

export interface LiveState {
	chain: { title: string; hits: number | null; maxLength: number | null; timeout: number | null; checkedAt: string | null; startsAt: string | null } | null;
	war: { enemy: string; ours: number; theirs: number; target: number | null; startsAt: string; live: boolean } | null;
}

export interface ComingUp {
	id: string;
	kind: "shift" | "chain" | "event" | "war" | "raffle" | "torn" | "crime" | "giveaway" | "game";
	title: string;
	start: string;
	/** Null for something that happens at one moment, and for a war with no end yet. */
	end: string | null;
	/** Theirs to turn up for. */
	yours: boolean;
	href: string;
}

export interface ChatMember {
	id: number;
	name: string;
	position: string | null;
	status: "Online" | "Idle" | "Offline";
	seen: string | null;
	state: string;
	about: string | null;
	/** Helps run the faction. */
	leader?: boolean;
}

export interface ChatRoster {
	you: number;
	/** When the faction site last checked everyone's status. */
	checkedAt: string | null;
	members: ChatMember[];
	/** The line leadership pinned to the chat. */
	notice?: { id: number; text: string; by: string | null } | null;
}

export interface Need {
	id: string;
	tone: "bad" | "warn" | "info";
	text: string;
	href: string;
	action: string;
}

export interface BankSummary {
	balance: number | null;
	pending: { id: number; text: string }[];
	message?: string;
}

export interface DeskRequest {
	id: number;
	memberId: number;
	name: string;
	kind: "money" | "item";
	text: string;
	amount: number | null;
	note: string | null;
	at: string;
	balance: number | null;
	over: boolean;
	/** Unpaid payouts, on top of the request. */
	owed: number;
}

export interface Desk {
	banker: true;
	requests: DeskRequest[];
	vault: {
		money: number | null;
		held: number;
		/** The vault less every member's balance. */
		left: number | null;
		owedTotal: number;
		updatedAt: string | null;
		balances: { id: number; name: string; money: number; owed: number }[];
	};
	message?: string;
}

export interface Waiting {
	banker: boolean;
	waiting: { id: number; name: string; text: string }[];
}

export interface ReviveBox {
	mine: { id: number; reviver: string | null } | null;
	/** Only filled for members who told the site they can revive. */
	others: { id: number; memberId: number; name: string; at: string; reviver: string | null; yours: boolean }[];
	message?: string;
}

export interface CrimeSlots {
	/** The crime the member is already in. */
	current: string | null;
	/** That crime, and the soonest it can run. */
	mine?: { crime: string; level: number; position: string; open: number; readyAt: string | null } | null;
	openSlots: number;
	slots: { crimeId: number; crime: string; level: number; position: string; rate: number; exact: boolean; runs: number }[];
}

export interface MemberFile {
	name: string;
	position: string | null;
	days: number | null;
	owed: number;
	awayUntil: string | null;
	warnings: number;
	standards: { label: string; detail: string; state: "on_track" | "behind" | "in_progress" | "waiting" | "exempt" }[];
	notes: { kind: string; body: string; author: string | null; at: string }[];
}

/** What our own fights say about a player's battle stats, and the Fair Fight the asking member would get. */
export interface FFEstimate {
	id: number;
	total: number;
	/** Battle score (the four stats' square roots added up). Older site versions don't send it. */
	score?: number;
	/** "atleast": from our fights. "spy": a recent spy report, exact. "model": the site's guess from public numbers. */
	kind: "estimate" | "atleast" | "spy" | "model";
	samples: number;
	fairFight: number | null;
	/** The viewer's own battle score, when the site knows it. */
	mine?: number;
	updated: number;
	/** spy: the day it was taken, YYYY-MM-DD. */
	spiedOn?: string;
	/** model: how far off it is typically, as a ratio. */
	typical?: number;
	/** model: few players like this one were learned from, so the guess is more of a floor than an estimate. */
	rough?: boolean;
}

export interface LeadershipBox {
	leadership: boolean;
	items: Omit<Need, "action">[];
}

/** The parts that differ between the browser extension and Torn PDA. */
export interface RisingHost {
	ask(path: SitePath, body?: Record<string, unknown>): Promise<SiteAnswer<unknown>>;
	/** Resolves once the text is on the clipboard. */
	copy(text: string): Promise<void>;
	/** A line for the Rising box when the player has to update by hand. */
	updateNotice(): Promise<{ text: string; action: string } | null>;
	/** Tells the player they were mentioned, unless another tab says they have seen it. Does nothing where alerts aren't possible. */
	mention(mention: { id: number; text: string; seen: boolean }): void;
	/** Named in problem reports. */
	device(): string;
}

export let RISING_HOST: RisingHost;

export function setRisingHost(host: RisingHost) {
	RISING_HOST = host;
}
