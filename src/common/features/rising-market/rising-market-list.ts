import { elementBuilder } from "@common/utilities/dom/dom";
import { findAllElements, findElement } from "@common/utilities/dom/find-elements";
import { settings } from "@common/utilities/storage/database";
import { getPageStatus } from "@common/utilities/torn";
import { Feature } from "@features/feature";
import { siteUrl } from "@features/rising-shared/site-client";
import styles from "./rising-market.module.css";

/** A small link on each item in your inventory that opens the faction market's Sell form with that item filled in. It only opens a page on the faction site. */
function addLinks() {
	for (const row of findAllElements("li[data-item]:not([data-rising-list])")) {
		const id = Number(row.dataset.item);
		const name = findElement(".name-wrap", row, true);
		if (!Number.isInteger(id) || id <= 0 || !name) continue;

		row.dataset.risingList = "1";
		const link = elementBuilder({
			type: "a",
			class: styles.list,
			href: siteUrl(`/market/new?kind=sell&item=${id}`),
			text: "List",
			attributes: { target: "_blank", rel: "noopener noreferrer", title: "Sell this to the faction on The Rising's market" },
		});
		// Keep the click from also opening the item's own panel.
		link.addEventListener("click", (event) => event.stopPropagation());
		name.appendChild(link);
	}
}

let started = false;

function start() {
	if (started) return;
	started = true;
	let timer: ReturnType<typeof setTimeout> | undefined;
	new MutationObserver((mutations) => {
		if (mutations.every((m) => (m.target as Element).closest?.(`.${styles.list}`))) return;
		clearTimeout(timer);
		timer = setTimeout(addLinks, 400);
	}).observe(document.body, { childList: true, subtree: true });
	addLinks();
}

export default class RisingMarketListFeature extends Feature {
	constructor() {
		super("List inventory items on the faction market", "rising");
	}

	override precondition() {
		return getPageStatus().access;
	}

	override isEnabled() {
		return settings.pages.rising.market;
	}

	override execute() {
		start();
	}

	override storageKeys() {
		return ["settings.pages.rising.market"];
	}
}
