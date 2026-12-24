import type { BankSummary, Desk, LiveState, Need, SiteAnswer } from "@/membership/faction-site";
import { RISING_SITE } from "@/membership/membership";
import { BACKGROUND_SERVICE } from "@/services/proxy-services";

export const getLiveState = () => BACKGROUND_SERVICE.askFactionSite("live") as Promise<SiteAnswer<LiveState>>;
export const getNeeds = () => BACKGROUND_SERVICE.askFactionSite("needs") as Promise<SiteAnswer<{ needs: Need[] }>>;
export const getBank = () => BACKGROUND_SERVICE.askFactionSite("bank") as Promise<SiteAnswer<BankSummary>>;
export const postBank = (body: { amount: string; note: string } | { cancel: number }) =>
	BACKGROUND_SERVICE.askFactionSite("bank", body) as Promise<SiteAnswer<BankSummary>>;
export const getDesk = () => BACKGROUND_SERVICE.askFactionSite("desk") as Promise<SiteAnswer<Desk | { banker: false }>>;
export const decideRequest = (id: number, status: "sent" | "declined") =>
	BACKGROUND_SERVICE.askFactionSite("desk", { id, status }) as Promise<SiteAnswer<Desk>>;
const takeTarget = () => BACKGROUND_SERVICE.askFactionSite("next", {}) as Promise<SiteAnswer<{ target: { id: number; name: string } | null }>>;

export const siteUrl = (path: string) => `${RISING_SITE}${path}`;

/** Asks the faction site for the best free chain target and opens the attack page. Only ever called from the member's own click. */
export async function hitNext(button: HTMLButtonElement): Promise<void> {
	const label = button.textContent;
	button.disabled = true;
	button.textContent = "Finding…";

	const answer = await takeTarget();
	if (answer.ok && answer.data.target) {
		button.textContent = `Opening ${answer.data.target.name}`;
		location.href = `https://www.torn.com/page.php?sid=attack&user2ID=${answer.data.target.id}`;
		return;
	}

	button.textContent = answer.ok ? "No free targets" : "Try again";
	button.title = answer.ok ? "Every target is hospitalised, taken or too strong right now." : answer.error;
	setTimeout(() => {
		button.textContent = label;
		button.disabled = false;
	}, 3000);
}
