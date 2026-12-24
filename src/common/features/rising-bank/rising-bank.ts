import { isInternalFaction } from "@common/pages/factions-page";
import { createContainer } from "@common/utilities/dom/containers";
import { elementBuilder } from "@common/utilities/dom/dom";
import { requireElement } from "@common/utilities/dom/requires";
import { formatNumber } from "@common/utilities/formatting";
import { settings } from "@common/utilities/storage/database";
import { Feature } from "@features/feature";
import type { BankSummary, SiteAnswer } from "@features/rising-shared/site";
import { getBank, postBank } from "@features/rising-shared/site-client";
import styles from "./rising-bank.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

async function showBank() {
	const tabs = await requireElement(".faction-tabs");
	const { content } = createContainer("The Rising bank", { id: "risingBank", nextElement: tabs, spacer: true });

	const balance = elementBuilder({ type: "p", text: "Loading…" });
	const message = elementBuilder({ type: "p", class: styles.message, attributes: { role: "status" } });
	const pending = elementBuilder({ type: "div", class: styles.pending });
	const amount = elementBuilder({
		type: "input",
		attributes: { name: "amount", placeholder: "Amount, e.g. 25m", "aria-label": "Amount", required: "", autocomplete: "off" },
	});
	const note = elementBuilder({
		type: "input",
		attributes: { name: "note", placeholder: "What it's for (optional)", "aria-label": "Note", maxlength: "200", autocomplete: "off" },
	});
	const submit = elementBuilder({ type: "button", class: sharedStyles.button, text: "Request money", attributes: { type: "submit" } });

	content.appendChild(
		elementBuilder({
			type: "div",
			class: styles.bank,
			children: [
				balance,
				elementBuilder({
					type: "form",
					children: [amount, note, submit],
					events: {
						submit: (event) => {
							event.preventDefault();
							void send(postBank({ amount: amount.value, note: note.value })).then((sent) => {
								if (sent) amount.value = note.value = "";
							});
						},
					},
				}),
				message,
				pending,
			],
		}),
	);

	show(await getBank());

	async function send(request: Promise<SiteAnswer<BankSummary>>) {
		submit.disabled = true;
		message.textContent = "Sending…";

		const answer = await request.finally(() => (submit.disabled = false));
		show(answer);
		return answer.ok;
	}

	function show(answer: SiteAnswer<BankSummary>) {
		if (!answer.ok) {
			message.textContent = answer.error;
			if (balance.textContent === "Loading…") balance.textContent = "Your vault balance isn't available right now.";
			return;
		}

		const { data } = answer;
		message.textContent = data.message ?? "";
		balance.textContent =
			data.balance === null
				? "Ask leadership for money from your vault balance."
				: `Your vault balance: ${formatNumber(data.balance, { currency: true })}. Requests go to leadership.`;
		pending.replaceChildren(
			...data.pending.map(({ id, text }) =>
				elementBuilder({
					type: "span",
					children: [
						`Waiting: ${text} `,
						elementBuilder({
							type: "button",
							text: "cancel",
							attributes: { type: "button" },
							events: { click: () => void send(postBank({ cancel: id })) },
						}),
					],
				}),
			),
		);
	}
}

export default class RisingBankFeature extends Feature {
	constructor() {
		super("Bank Requests", "rising");
	}

	override precondition() {
		return isInternalFaction;
	}

	override isEnabled() {
		return settings.pages.rising.bank;
	}

	override async execute() {
		await showBank();
	}

	override requiresScreenInformation() {
		return false;
	}
}
