import { isInternalFaction } from "@common/pages/factions-page";
import { createContainer } from "@common/utilities/dom/containers";
import { elementBuilder } from "@common/utilities/dom/dom";
import { requireElement } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { Feature } from "@features/feature";
import { getLeadershipBox, siteUrl } from "@features/rising-shared/site-client";
import styles from "./rising-leadership.module.css";
import boxStyles from "@features/rising-box/rising-box.module.css";

async function showWaiting() {
	const tabs = await requireElement(".faction-tabs");
	const answer = await getLeadershipBox();
	if (!answer.ok || !answer.data.items.length) return;

	const { content } = createContainer(`Waiting for leadership (${answer.data.items.length})`, { id: "risingLeadership", nextElement: tabs, spacer: true });
	content.appendChild(
		elementBuilder({
			type: "div",
			class: styles.waiting,
			children: answer.data.items.map(({ tone, text, href }) =>
				elementBuilder({
					type: "a",
					class: boxStyles.need,
					href: siteUrl(href),
					text,
					dataset: { tone },
					attributes: { target: "_blank", rel: "noopener noreferrer" },
				}),
			),
		}),
	);
}

export default class RisingLeadershipFeature extends Feature {
	constructor() {
		super("Waiting for Leadership", "rising");
	}

	override precondition() {
		return isInternalFaction;
	}

	override isEnabled() {
		return settings.pages.rising.leadership;
	}

	override async execute() {
		await showWaiting();
	}

	override requiresScreenInformation() {
		return false;
	}
}
