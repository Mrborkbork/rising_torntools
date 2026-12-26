import { getTravelDuration } from "@common/pages/travel-home-page";
import { elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElementOptionally } from "@common/utilities/dom/requires";
import { addCustomListener, EVENT_CHANNELS } from "@common/utilities/events";
import { settings } from "@common/utilities/storage/database";
import { getPageStatus, isAbroad, isFlying } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import { getCrimeSlots } from "@features/rising-shared/site-client";
import { flightAdvice } from "./flight-advice";
import styles from "./rising-flight.module.css";

const ID = "risingFlight";

async function showAdvice() {
	const old = findElement(`#${ID}`, true);
	if (!settings.pages.rising.flightWarning) return old?.remove();

	const [answer, oneWay] = await Promise.all([getCrimeSlots(), getTravelDuration()]);
	const advice = answer.ok && answer.data.mine && oneWay ? flightAdvice(answer.data.mine, oneWay, Date.now()) : null;
	if (!advice) return findElement(`#${ID}`, true)?.remove();

	const panel = await requireElementOptionally("[class*='departPanel___']");
	if (!panel) return;

	const line = findElement(`#${ID}`, true) ?? elementBuilder({ type: "p", id: ID, class: styles.advice, attributes: { role: "status" } });
	if (line.dataset.level !== advice.level) line.dataset.level = advice.level;
	if (line.textContent !== advice.text) line.textContent = advice.text;
	// On a phone the panel moves to the country that was picked.
	if (line.nextElementSibling !== panel) panel.before(line);
}

export default class RisingFlightFeature extends Feature {
	constructor() {
		super("Flight Warning", "rising");
	}

	override precondition() {
		return getPageStatus().access && !isFlying() && !isAbroad();
	}

	override isEnabled() {
		return settings.pages.rising.flightWarning;
	}

	override initialise() {
		addCustomListener(EVENT_CHANNELS.TRAVEL_HOME__SELECT_COUNTRY, () => void showAdvice());
		addCustomListener(EVENT_CHANNELS.TRAVEL_HOME__SELECT_TYPE, () => void showAdvice());
		// The page can stay open for a while before take-off.
		setInterval(() => !document.hidden && void showAdvice(), TO_MILLIS.MINUTES);
	}

	override async execute() {
		await showAdvice();
	}

	override requiresScreenInformation() {
		return false;
	}
}
