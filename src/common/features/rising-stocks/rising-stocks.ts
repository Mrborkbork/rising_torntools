import { elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElement } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { getPageStatus } from "@common/utilities/torn";
import { Feature } from "@features/feature";
import { getStocks, siteUrl } from "@features/rising-shared/site-client";
import { buyLine, holdingsLine } from "./stock-text";
import styles from "./rising-stocks.module.css";

const ID = "risingStocks";

async function showStocks() {
	if (findElement(`#${ID}`, true)) return;
	const answer = await getStocks();
	if (!answer.ok || findElement(`#${ID}`, true)) return;
	const { buys, holdings } = answer.data;
	if (!buys.length && !holdings) return;

	const box = elementBuilder({ type: "div", id: ID, class: styles.box });
	box.appendChild(elementBuilder({ type: "p", class: styles.title, text: "The Rising: best stock blocks to buy next" }));
	for (const buy of buys.slice(0, 3)) box.appendChild(elementBuilder({ type: "p", text: buyLine(buy) }));
	if (holdings) box.appendChild(elementBuilder({ type: "p", class: styles.quiet, text: holdingsLine(holdings) }));
	box.appendChild(
		elementBuilder({
			type: "p",
			class: styles.quiet,
			children: [
				elementBuilder({
					type: "a",
					class: styles.link,
					href: siteUrl("/stocks"),
					text: "All stocks and a budget planner",
					attributes: { target: "_blank", rel: "noopener noreferrer" },
				}),
			],
		}),
	);

	const root = await requireElement("#stockmarketroot");
	root.insertAdjacentElement("beforebegin", box);
}

export default class RisingStocksFeature extends Feature {
	constructor() {
		super("Stock tips", "rising");
	}

	override precondition() {
		return getPageStatus().access;
	}

	override isEnabled() {
		return settings.pages.rising.stocks;
	}

	override async execute() {
		await showStocks();
	}

	override storageKeys() {
		return ["settings.pages.rising.stocks"];
	}
}
