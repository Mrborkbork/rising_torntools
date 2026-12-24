import { isInternalFaction } from "@common/pages/factions-page";
import { createContainer } from "@common/utilities/dom/containers";
import { elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElement } from "@common/utilities/dom/requires";
import { formatNumber, formatTime } from "@common/utilities/formatting";
import { settings } from "@common/utilities/storage/database";
import { TO_MILLIS } from "@common/utilities/utilities";
import { fillGiveMoney, moneyRootElement } from "@features/clickable-balances/give-money-form";
import { Feature } from "@features/feature";
import { RISING_HOST } from "@features/rising-shared/site";
import type { Desk, DeskRequest, SiteAnswer } from "@features/rising-shared/site";
import { decideRequest, getDesk, profileUrl } from "@features/rising-shared/site-client";
import styles from "./rising-desk.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const REFRESH = TO_MILLIS.MINUTES;
const GIVE_MONEY_HASH = "#/tab=controls&option=give-to-user";

let ticker: ReturnType<typeof setInterval> | undefined;

const money = (amount: number) => formatNumber(amount, { currency: true });
const ago = (at: string) => formatTime({ milliseconds: Date.parse(at) }, { type: "ago", short: true });

async function showDesk() {
	const first = await getDesk();
	// Only bankers get a desk. If the site is down, the bank box above already says so.
	if (!first.ok || !first.data.banker) return;

	const tabs = await requireElement(".faction-tabs");
	const { content } = createContainer("Bank desk", { id: "risingDesk", nextElement: tabs, spacer: true });

	const vault = elementBuilder({ type: "p" });
	const message = elementBuilder({ type: "p", class: styles.message, attributes: { role: "status" } });
	const requests = elementBuilder({ type: "ul", class: styles.requests });
	const search = elementBuilder({
		type: "input",
		attributes: { type: "search", placeholder: "Find a member", "aria-label": "Find a member" },
		events: { input: filterBalances },
	});
	const balances = elementBuilder({ type: "ul", class: styles.balances });

	content.appendChild(
		elementBuilder({
			type: "div",
			class: styles.desk,
			children: [
				vault,
				requests,
				message,
				elementBuilder({
					type: "details",
					children: [elementBuilder({ type: "summary", text: "Members' vault balances and payouts owed" }), search, balances],
				}),
			],
		}),
	);

	show(first.data);
	clearInterval(ticker);
	ticker = setInterval(() => {
		if (document.visibilityState === "visible" && !findElement("button:disabled", requests, true)) void refresh();
	}, REFRESH);

	async function refresh(): Promise<Desk | null> {
		const answer = await getDesk();
		if (!answer.ok) message.textContent = answer.error;
		else if (answer.data.banker) return show(answer.data);

		return null;
	}

	function show(desk: Desk): Desk {
		const { money: funds, held, left, owedTotal, updatedAt } = desk.vault;
		vault.textContent =
			funds === null || !updatedAt
				? "The vault hasn't been read yet. The faction site needs a key with Faction API Access."
				: [
						`In the vault ${money(funds)}`,
						`Members' balances ${money(held)}`,
						left === null ? null : `Left for the faction ${money(left)}`,
						owedTotal ? `Payouts owed ${money(owedTotal)}` : null,
						`Checked ${ago(updatedAt)}`,
					]
						.filter(Boolean)
						.join(" · ");
		requests.replaceChildren(
			...(desk.requests.length ? desk.requests.map(buildRequest) : [elementBuilder({ type: "li", class: styles.quiet, text: "No requests waiting." })]),
		);
		balances.replaceChildren(
			...desk.vault.balances.map(({ id, name, money: balance, owed }) =>
				elementBuilder({
					type: "li",
					children: [
						elementBuilder({ type: "a", href: profileUrl(id), text: name }),
						elementBuilder({ type: "span", text: owed ? `${money(balance)} · owed ${money(owed)}` : money(balance) }),
					],
				}),
			),
		);
		filterBalances();
		return desk;
	}

	function filterBalances() {
		const wanted = search.value.trim().toLowerCase();
		for (const row of balances.children) (row as HTMLElement).hidden = !row.firstElementChild!.textContent.toLowerCase().includes(wanted);
	}

	function buildRequest(request: DeskRequest) {
		const { id, memberId, name, amount, text, note, at, balance, over, owed } = request;

		const facts = [`asked ${ago(at)}`];
		if (note) facts.push(`“${note}”`);
		if (amount !== null) facts.push(balance === null ? "vault balance unknown" : `vault balance ${money(balance)}`);
		if (owed) facts.push(`also owed ${money(owed)} in payouts`);

		const actions = [
			...(amount === null
				? []
				: [
						button("Fill in", "Put this member and amount in Torn's give money form", () => fill(request, amount), true),
						button("Copy", "Copy the exact amount", async () => {
							await RISING_HOST.copy(amount.toString());
							message.textContent = `Copied ${amount}.`;
						}),
					]),
			button("Mark as sent", "Only after you've sent it in Torn", () => decide(decideRequest(id, "sent"))),
			button("Decline", "Turn this request down", async (self) => {
				if (self.dataset.sure) return decide(decideRequest(id, "declined"));

				self.dataset.sure = "true";
				self.textContent = "Really decline?";
			}),
		];

		return elementBuilder({
			type: "li",
			class: styles.request,
			children: [
				elementBuilder({
					type: "div",
					children: [
						elementBuilder({ type: "a", href: profileUrl(memberId), text: name }),
						elementBuilder({ type: "b", text: ` ${text}` }),
						...(over ? [elementBuilder({ type: "span", class: styles.over, text: " More than their balance" })] : []),
						elementBuilder({ type: "div", class: styles.facts, text: facts.join(" · ") }),
					],
				}),
				elementBuilder({ type: "div", class: styles.actions, children: actions }),
			],
		});
	}

	function button(label: string, title: string, action: (self: HTMLButtonElement) => Promise<void>, main = false) {
		const self: HTMLButtonElement = elementBuilder({
			type: "button",
			class: main ? sharedStyles.button : styles.plain,
			text: label,
			attributes: { type: "button", title },
			events: {
				click: () => {
					self.disabled = true;
					action(self)
						.catch(() => (message.textContent = "That didn't work. Try again."))
						.finally(() => (self.disabled = false));
				},
			},
		});
		return self;
	}

	async function decide(answer: Promise<SiteAnswer<Desk>>) {
		const result = await answer;
		if (!result.ok) {
			message.textContent = result.error;
			return;
		}

		show(result.data);
		message.textContent = result.data.message ?? "";
	}

	async function fill({ id, name, memberId, text }: DeskRequest, amount: number) {
		message.textContent = "Checking the request…";
		// Another banker may have paid it since this page loaded.
		const desk = await refresh();
		if (!desk) return;
		if (!desk.requests.some((request) => request.id === id)) {
			message.textContent = `${name}'s request has already been dealt with. Don't pay it again.`;
			return;
		}

		if (!moneyRootElement()) {
			message.textContent = "Opening Torn's give money page…";
			location.hash = GIVE_MONEY_HASH;
			await requireElement("#faction-give-to-user-root [class*='money___'] [class*='userAutocomplete___']").catch(() => null);
		}

		message.textContent = fillGiveMoney(`${name} [${memberId}]`, amount)
			? `Filled in ${text} for ${name}. Check it, then press Torn's own button. After that, press Mark as sent.`
			: "Open Controls, then Give to user, and press Fill in again.";
	}
}

export default class RisingDeskFeature extends Feature {
	constructor() {
		super("Bank Desk", "rising");
	}

	override precondition() {
		return isInternalFaction;
	}

	override isEnabled() {
		return settings.pages.rising.desk;
	}

	override async execute() {
		await showDesk();
	}

	override requiresScreenInformation() {
		return false;
	}
}
