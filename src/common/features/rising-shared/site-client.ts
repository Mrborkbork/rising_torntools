import { hideKey } from "./hide-key";
import { seenProblems } from "./problem-log";
import { RISING_HOST, RISING_SITE } from "./site";
import type {
	BankSummary,
	FFEstimate,
	ChatRoster,
	ComingUp,
	CrimeSlots,
	Desk,
	LeadershipBox,
	LiveState,
	MarketDeal,
	MarketItemInfo,
	MarketSummary,
	MemberFile,
	Need,
	ReviveBox,
	SiteAnswer,
	StandingSummary,
	StockAdvice,
	TravelAdvice,
	AddictionAdvice,
	WantedPlayer,
} from "./site";

export const getLiveState = () => RISING_HOST.ask("live") as Promise<SiteAnswer<LiveState>>;
export const getNeeds = () => RISING_HOST.ask("needs") as Promise<SiteAnswer<{ needs: Need[] }>>;
export const getBank = () => RISING_HOST.ask("bank") as Promise<SiteAnswer<BankSummary>>;
export const postBank = (body: { amount: string; note: string } | { cancel: number }) => RISING_HOST.ask("bank", body) as Promise<SiteAnswer<BankSummary>>;
export const getDesk = () => RISING_HOST.ask("desk") as Promise<SiteAnswer<Desk | { banker: false }>>;
export const decideRequest = (id: number, status: "sent" | "declined") => RISING_HOST.ask("desk", { id, status }) as Promise<SiteAnswer<Desk>>;
export const getRevives = () => RISING_HOST.ask("revive") as Promise<SiteAnswer<ReviveBox>>;
export const postRevive = (body: { action: "ask" } | { action: "cancel" | "claim"; id: number }) =>
	RISING_HOST.ask("revive", body) as Promise<SiteAnswer<ReviveBox>>;
export const getChatRoster = () => RISING_HOST.ask("roster") as Promise<SiteAnswer<ChatRoster>>;
export const getComingUp = () => RISING_HOST.ask("events") as Promise<SiteAnswer<{ events: ComingUp[] }>>;
export const getCrimeSlots = () => RISING_HOST.ask("crime") as Promise<SiteAnswer<CrimeSlots>>;
export const getMemberFile = (id: number) =>
	RISING_HOST.ask(`member?id=${id}`) as Promise<SiteAnswer<{ allowed: false } | { allowed: true; file: MemberFile | null }>>;
export const getFF = (id: number) => RISING_HOST.ask(`ff?ids=${id}`) as Promise<SiteAnswer<{ players: FFEstimate[] }>>;
export const getMarketItem = (id: number) => RISING_HOST.ask(`market?items=${id}`) as Promise<SiteAnswer<{ items: MarketItemInfo[] }>>;
export const getMarketDeals = (partner: number) => RISING_HOST.ask(`market?trade=${partner}`) as Promise<SiteAnswer<{ deals: MarketDeal[] }>>;
export const getMarketSummary = () => RISING_HOST.ask("market") as Promise<SiteAnswer<MarketSummary>>;
export const markDealDone = (offer: number) => RISING_HOST.ask("market", { offer }) as Promise<SiteAnswer<{ done: boolean; message: string }>>;
export const getLeadershipBox = () => RISING_HOST.ask("attention") as Promise<SiteAnswer<LeadershipBox>>;
export const takeTarget = () => RISING_HOST.ask("next", {}) as Promise<SiteAnswer<{ target: { id: number; name: string } | null }>>;

export const attackUrl = (id: number) => `https://www.torn.com/page.php?sid=attack&user2ID=${id}`;
export const siteUrl = (path: string) => `${RISING_SITE}${path}`;

/** Asks the faction site for the best free chain target and opens the attack page. Only ever called from the member's own click. */
export async function hitNext(button: HTMLButtonElement): Promise<void> {
	const label = button.textContent;
	button.disabled = true;
	button.textContent = "Finding…";

	const answer = await takeTarget();
	if (answer.ok && answer.data.target) {
		button.textContent = `Opening ${answer.data.target.name}`;
		location.href = attackUrl(answer.data.target.id);
		return;
	}

	button.textContent = answer.ok ? "No free targets" : "Try again";
	button.title = answer.ok ? "Every target is hospitalised, taken or too strong right now." : answer.error;
	setTimeout(() => {
		button.textContent = label;
		button.disabled = false;
	}, 3000);
}

export const profileUrl = (id: number) => `https://www.torn.com/profiles.php?XID=${id}`;

/** Sends what the player typed, plus the errors on this page. Only ever called from their own click. */
export async function sendProblem(message: string): Promise<SiteAnswer<{ message: string }>> {
	return RISING_HOST.ask("problem", {
		message,
		details: hideKey(seenProblems().join("\n\n")),
		page: `${location.origin}${location.pathname}`,
		device: RISING_HOST.device(),
	}) as Promise<SiteAnswer<{ message: string }>>;
}

export const getStanding = () => RISING_HOST.ask("standing") as Promise<SiteAnswer<StandingSummary>>;
export const getAddiction = () => RISING_HOST.ask("addiction") as Promise<SiteAnswer<AddictionAdvice>>;
export const getTravel = () => RISING_HOST.ask("travel") as Promise<SiteAnswer<TravelAdvice>>;
export const getStocks = () => RISING_HOST.ask("stocks") as Promise<SiteAnswer<StockAdvice>>;
export const getWanted = (id: number) => RISING_HOST.ask(`wanted?ids=${id}`) as Promise<SiteAnswer<{ players: WantedPlayer[] }>>;
