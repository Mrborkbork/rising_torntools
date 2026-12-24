import { isInternalFaction } from "@common/pages/factions-page";
import { createContainer } from "@common/utilities/dom/containers";
import { elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElement } from "@common/utilities/dom/requires";
import { addCustomListener, EVENT_CHANNELS } from "@common/utilities/events";
import { settings } from "@common/utilities/storage/database";
import { Feature } from "@features/feature";
import { getCrimeSlots } from "@features/rising-shared/site-client";
import styles from "./rising-crimes.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const ID = "risingCrimes";

async function showSlots() {
	const root = await requireElement("#faction-crimes-root");
	const answer = await getCrimeSlots();
	// Nothing to suggest to someone who is in a crime, or when none is open.
	if (!settings.pages.rising.crimes || !answer.ok || answer.data.current || !answer.data.openSlots) {
		findElement(`#${ID}`, true)?.remove();
		return;
	}

	const { content } = createContainer("Crime slots that suit you", { id: ID, nextElement: root, spacer: true });
	const message = elementBuilder({ type: "p", attributes: { role: "status" } });
	const { slots, openSlots } = answer.data;

	content.appendChild(
		elementBuilder({
			type: "div",
			class: styles.crimes,
			children: slots.length
				? [
						elementBuilder({
							type: "ul",
							children: slots.map(({ crimeId, crime, level, position, rate, exact, runs }) =>
								elementBuilder({
									type: "li",
									children: [
										elementBuilder({
											type: "span",
											children: [
												elementBuilder({ type: "b", text: `${position} in ${crime}` }),
												` (level ${level}). You averaged ${rate}% ${exact ? "in this role" : "in this role in another crime"}, over ${runs} ${runs === 1 ? "crime" : "crimes"}.`,
											],
										}),
										elementBuilder({
											type: "button",
											class: sharedStyles.button,
											text: "Show me",
											attributes: { type: "button" },
											events: {
												click: () => {
													const row = findElement(`[data-oc-id="${crimeId}"]`, true);
													if (row) row.scrollIntoView({ behavior: "smooth", block: "center" });
													message.textContent = row ? "" : "Open the Recruiting tab below, then press Show me again.";
												},
											},
										}),
									],
								}),
							),
						}),
						message,
					]
				: [
						elementBuilder({
							type: "p",
							text: `${openSlots} ${openSlots === 1 ? "slot is" : "slots are"} open, but none match a role you've done well in before. Torn shows your pass rate on each one.`,
						}),
					],
		}),
	);
}

export default class RisingCrimesFeature extends Feature {
	constructor() {
		super("Crime Slot Suggestions", "rising");
	}

	override precondition() {
		return isInternalFaction;
	}

	override isEnabled() {
		return settings.pages.rising.crimes;
	}

	override initialise() {
		addCustomListener(EVENT_CHANNELS.FACTION_CRIMES2, () => void showSlots());
	}

	override async execute() {
		if (findElement("#faction-crimes-root .tt-oc2-list", true)) await showSlots();
	}

	override requiresScreenInformation() {
		return false;
	}
}
