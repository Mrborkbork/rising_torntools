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
	| "market"
	| "standing"
	| "stocks"
	| "travel"
	| "addiction"
	| `wanted?ids=${string}`
	| `market?items=${number}`
	| `market?trade=${number}`
	| `ff?ids=${number}`;
export type SiteAnswer<T> = { ok: true; data: T } | { ok: false; error: string };

export interface MarketListing {
	id: number;
	kind: "sell" | "buy";
	seller: string;
	sellerId: number;
	quantity: number;
	/** Each; null means "make an offer". */
	price: number | null;
	/** Percent against Torn's market value, negative is cheaper. */
	vs: number | null;
	mine: boolean;
}

export interface MarketItemInfo {
	id: number;
	name: string;
	market: number | null;
	listings: MarketListing[];
}

export interface MarketDeal {
	offerId: number;
	/** What you do in the trade: pay (you are buying) or send (you are selling). */
	role: "pay" | "send";
	partner: string;
	partnerId: number;
	item: string;
	quantity: number;
	price: number;
	total: number;
	/** Only the listing's owner confirms that the trade happened. */
	canComplete: boolean;
}

export interface MarketSummary {
	offers: number;
	deals: { id: number; text: string }[];
}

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
	kind: "estimate" | "atleast";
	samples: number;
	fairFight: number | null;
	updated: number;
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

export interface WantedPlayer {
	id: number;
	name: string;
	severity: string;
	severityText: string;
	reason: string;
	summary: string;
	owed: string;
}

export interface StandingSummary {
	standards: { label: string; detail: string; state: string; stateText: string }[];
	season: {
		name: string;
		state: string;
		rank: number | null;
		of: number;
		points: number;
		tier: string | null;
		next: string | null;
		toNext: number;
		daysLeft: number;
		projected: number | null;
	} | null;
	boards: { id: string; label: string; emoji: string; place: number; of: number; value: string }[];
}

export interface AddictionAdvice {
	known: boolean;
	ap: number;
	level: "low" | "watch" | "high" | "risk";
	risk: number;
	xanaxLeft: number;
	daysToClear: number;
	calibrated: boolean;
	updatedAt: string | null;
}

export interface TravelAdvice {
	updatedAt: string | null;
	trips: {
		country: string;
		place: string;
		lead: string;
		items: number;
		profit: number;
		perHour: number;
		roundTripMinutes: number;
		stock: number;
		note: string | null;
	}[];
}

export interface StockAdvice {
	updatedAt: string | null;
	buys: { acronym: string; name: string; block: number; cost: number; perDay: number; yearly: number; payback: number }[];
	holdings: { perDay: number; worth: number; rows: { acronym: string; name: string; blocks: number; perDay: number | null; spare: number }[] } | null;
}
