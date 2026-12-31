import { elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElementOptionally } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { getPageStatus, isAbroad, isFlying } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import { getTravel, siteUrl } from "@features/rising-shared/site-client";
import { tripLine } from "./travel-text";
import styles from "./rising-travel.module.css";

const ID = "risingTravel";

async function showTrips() {
	const old = findElement(`#${ID}`, true);
	if (!settings.pages.rising.travel) return old?.remove();
	const answer = await getTravel();
	if (!answer.ok || !answer.data.trips.length) return old?.remove();
	const panel = await requireElementOptionally("[class*='departPanel___']");
	if (!panel) return;

	const box = old ?? elementBuilder({ type: "div", id: ID, class: styles.box });
	box.replaceChildren(elementBuilder({ type: "p", class: styles.title, text: "The Rising: best trips right now" }));
	for (const trip of answer.data.trips) {
		box.appendChild(elementBuilder({ type: "p", text: tripLine(trip) }));
		if (trip.note) box.appendChild(elementBuilder({ type: "p", class: styles.warn, text: `${trip.lead}: ${trip.note}` }));
	}
	box.appendChild(
		elementBuilder({
			type: "p",
			class: styles.quiet,
			children: [
				elementBuilder({
					type: "a",
					class: styles.link,
					href: siteUrl("/travel"),
					text: "Open the travel planner",
					attributes: { target: "_blank", rel: "noopener noreferrer" },
				}),
			],
		}),
	);
	if (box.nextElementSibling !== panel) panel.before(box);
}

export default class RisingTravelFeature extends Feature {
	constructor() {
		super("Best Trips", "rising");
	}

	override precondition() {
		return getPageStatus().access && !isFlying() && !isAbroad();
	}

	override isEnabled() {
		return settings.pages.rising.travel;
	}

	override initialise() {
		// The page can stay open for a while, and stock moves.
		setInterval(() => !document.hidden && void showTrips(), TO_MILLIS.MINUTES * 2);
	}

	override async execute() {
		await showTrips();
	}

	override requiresScreenInformation() {
		return false;
	}

	override storageKeys() {
		return ["settings.pages.rising.travel"];
	}
}
