import { elementBuilder } from "@common/utilities/dom/dom";
import { requireContent } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { Feature } from "@features/feature";
import type { ReviveBox, SiteAnswer } from "@features/rising-shared/site";
import { getRevives, postRevive } from "@features/rising-shared/site-client";
import barStyles from "@features/rising-bar/rising-bar.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const isHospitalised = () => document.body.dataset.layout === "hospital";

let bar: HTMLElement | null = null;

async function update() {
	if (!settings.pages.rising.revive || !isHospitalised()) {
		bar?.remove();
		bar = null;
		return;
	}
	if (bar?.isConnected) return;

	const text = elementBuilder({ type: "span", text: "You're in hospital.", attributes: { role: "status" } });
	const button: HTMLButtonElement = elementBuilder({ type: "button", class: sharedStyles.button, text: "Ask our revivers", attributes: { type: "button" } });
	bar = elementBuilder({ type: "div", id: "tt-rising-revive", class: barStyles.bar, children: [text, button] });
	(await requireContent()).prepend(bar);

	let mine: ReviveBox["mine"] = null;
	button.addEventListener("click", () => void act(postRevive(mine ? { action: "cancel", id: mine.id } : { action: "ask" })));
	await act(getRevives());

	async function act(request: Promise<SiteAnswer<ReviveBox>>) {
		button.disabled = true;
		const answer = await request.finally(() => (button.disabled = false));
		if (!answer.ok) {
			text.textContent = answer.error;
			return;
		}

		mine = answer.data.mine;
		button.textContent = mine ? "Cancel" : "Ask our revivers";
		if (mine?.reviver) text.textContent = `${mine.reviver} is coming to revive you.`;
		else text.textContent = answer.data.message ?? (mine ? "You've asked for a revive. Nobody has taken it yet." : "You're in hospital.");
	}
}

export default class RisingReviveFeature extends Feature {
	constructor() {
		super("Faction Revives", "rising");
	}

	override isEnabled() {
		return settings.pages.rising.revive;
	}

	override initialise() {
		// Torn changes this without a reload when you enter or leave hospital.
		new MutationObserver(() => void update()).observe(document.body, { attributes: true, attributeFilter: ["data-layout"] });
	}

	override async execute() {
		await update();
	}

	override requiresScreenInformation() {
		return false;
	}
}
