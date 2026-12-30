import { elementBuilder, getHashParameters } from "@common/utilities/dom/dom";
import { findAllElements, findElement } from "@common/utilities/dom/find-elements";
import { requireElementOptionally } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { getPageStatus } from "@common/utilities/torn";
import { Feature } from "@features/feature";
import type { MarketDeal } from "@features/rising-shared/site";
import { getMarketDeals, markDealDone, siteUrl } from "@features/rising-shared/site-client";
import { checkDeal, dealSentence, readTradeLog } from "./trade-check";
import styles from "./rising-market.module.css";

const ID = "risingMarketTrade";

const ownId = () => Number(document.cookie.match(/(?:^|;\s*)uid=(\d+)/)?.[1]) || null;

/** Who you are trading with: the address has it when you start a trade, and the log's links name both of you once it is open. */
function partnerId(): number | null {
	const fromHash = Number(getHashParameters().get("userID"));
	if (Number.isInteger(fromHash) && fromHash > 0) return fromHash;

	const me = ownId();
	for (const anchor of findAllElements("#trade-container .log > li .desc a, #trade-container .info-msg-cont a")) {
		const id = Number(anchor.getAttribute("href")?.match(/XID=(\d+)/i)?.[1]);
		if (Number.isInteger(id) && id > 0 && id !== me) return id;
	}
	return null;
}

let partner: number | null = null;
let deals: MarketDeal[] = [];
let asking = false;

function draw() {
	const container = findElement("#trade-container", true);
	const old = findElement(`#${ID}`, true);
	if (!container || !deals.length) return old?.remove();

	const lines = findAllElements("#trade-container .log li .msg").map((li) => li.textContent);
	const contents = readTradeLog(lines);

	const box = elementBuilder({ type: "div", id: ID, class: styles.box });
	box.appendChild(elementBuilder({ type: "p", class: styles.title, text: `Agreed on the faction market with ${deals[0].partner}` }));
	for (const deal of deals) {
		box.appendChild(elementBuilder({ type: "p", text: dealSentence(deal) }));
		const checks = checkDeal(deal, contents);
		for (const check of checks) {
			const mark = check.ok === true ? "✓" : check.ok === false ? "✗" : "…";
			box.appendChild(
				elementBuilder({
					type: "p",
					class: check.ok === true ? styles.ok : check.ok === false ? styles.differs : styles.waiting,
					text: `${mark} ${check.text}`,
				}),
			);
		}
	}
	for (const deal of deals.filter((d) => d.canComplete)) {
		const button = elementBuilder({ type: "button", class: styles.button, text: `Mark ${deal.quantity.toLocaleString("en-GB")} × ${deal.item} as done` });
		button.title = "Press this after the trade has gone through in Torn. It only updates the faction market.";
		button.addEventListener("click", async () => {
			button.disabled = true;
			const answer = await markDealDone(deal.offerId);
			button.textContent = answer.ok ? answer.data.message : "Try again";
			if (answer.ok) deals = deals.filter((d) => d.offerId !== deal.offerId);
			else button.disabled = false;
		});
		box.appendChild(elementBuilder({ type: "p", children: [button] }));
	}
	box.appendChild(
		elementBuilder({
			type: "p",
			class: styles.waiting,
			children: [
				"Only accept when what is in the trade matches the deal. ",
				elementBuilder({
					type: "a",
					href: siteUrl("/market?tab=mine"),
					text: "Your deals",
					attributes: { target: "_blank", rel: "noopener noreferrer" },
				}),
			],
		}),
	);

	if (old) old.replaceWith(box);
	else (findElement("#trade-container > .title-black", true) ?? container.firstElementChild)?.insertAdjacentElement("afterend", box);
}

async function update() {
	const id = partnerId();
	if (!id) return;
	if (id !== partner && !asking) {
		asking = true;
		partner = id;
		const answer = await getMarketDeals(id);
		deals = answer.ok ? answer.data.deals : [];
		asking = false;
	}
	draw();
}

let started = false;

async function start() {
	if (started) return;
	started = true;
	const container = await requireElementOptionally("#trade-container");
	if (!container) return;

	let timer: ReturnType<typeof setTimeout> | undefined;
	new MutationObserver((mutations) => {
		if (mutations.every((m) => (m.target as Element).closest?.(`#${ID}`))) return;
		clearTimeout(timer);
		timer = setTimeout(() => void update(), 300);
	}).observe(container, { childList: true, subtree: true, characterData: true });
	window.addEventListener("hashchange", () => void update());
	await update();
}

export default class RisingMarketTradeFeature extends Feature {
	constructor() {
		super("Faction market on trades", "rising");
	}

	override precondition() {
		return getPageStatus().access;
	}

	override isEnabled() {
		return settings.pages.rising.market;
	}

	override async execute() {
		await start();
	}

	override storageKeys() {
		return ["settings.pages.rising.market"];
	}
}
