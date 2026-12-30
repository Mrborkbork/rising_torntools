import { elementBuilder, getHashParameters } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElementOptionally } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { getPageStatus } from "@common/utilities/torn";
import { Feature } from "@features/feature";
import type { MarketItemInfo, MarketListing } from "@features/rising-shared/site";
import { getMarketItem, siteUrl } from "@features/rising-shared/site-client";
import { listingText } from "./listing-text";
import styles from "./rising-market.module.css";

const ID = "risingMarketItem";

/** The item whose sellers are on screen: Torn keeps it in the address after the #. */
export function itemOnScreen(): number | null {
	const hash = getHashParameters();
	const view = hash.get("market/view");
	if (view !== "category" && view !== "search") return null;
	const id = Number(hash.get("itemID"));
	return Number.isInteger(id) && id > 0 ? id : null;
}

const link = (text: string, href: string, className = "") =>
	elementBuilder({ type: "a", class: className, href: siteUrl(href), text, attributes: { target: "_blank", rel: "noopener noreferrer" } });

function row(info: MarketItemInfo, listing: MarketListing) {
	const { text, tone } = listingText(listing);
	const line = link(text, `/market?tab=${listing.kind === "sell" ? "sell" : "buy"}&q=${encodeURIComponent(info.name)}`, styles.row);
	if (tone) line.classList.add(styles[tone]);
	return line;
}

function build(info: MarketItemInfo) {
	const selling = info.listings.filter((l) => l.kind === "sell");
	const wanted = info.listings.filter((l) => l.kind === "buy");
	const box = elementBuilder({ type: "div", id: ID, class: styles.box });
	box.dataset.item = String(info.id);
	box.appendChild(elementBuilder({ type: "p", class: styles.title, text: `The Rising's market: ${info.name}` }));

	const rows = elementBuilder({ type: "div", class: styles.rows });
	if (!selling.length && !wanted.length)
		rows.appendChild(elementBuilder({ type: "span", class: styles.waiting, text: "Nobody in the faction is selling or asking for this yet." }));
	for (const l of selling) rows.appendChild(row(info, l));
	for (const l of wanted) rows.appendChild(row(info, l));
	box.appendChild(rows);

	box.appendChild(
		elementBuilder({
			type: "div",
			class: styles.actions,
			children: [
				link("Sell yours to the faction", `/market/new?kind=sell&item=${info.id}`),
				link("Ask the faction for it", `/market/new?kind=buy&item=${info.id}`),
			],
		}),
	);
	return box;
}

let shown = 0;

async function show() {
	const id = itemOnScreen();
	const old = findElement(`#${ID}`, true);
	if (!id) return old?.remove();
	if (old?.dataset.item === String(id)) return;
	old?.remove();

	const list = await requireElementOptionally("[class*='sellerList___']");
	if (!list || itemOnScreen() !== id || findElement(`#${ID}`, true)) return;

	const answer = await getMarketItem(id);
	// Torn may have moved on to another item, or drawn the box in the meantime.
	if (!answer.ok || itemOnScreen() !== id || findElement(`#${ID}`, true)) return;
	const info = answer.data.items.find((i) => i.id === id);
	if (!info) return;
	const current = findElement("[class*='sellerList___']", true);
	(current ?? list).insertAdjacentElement("beforebegin", build(info));
}

function watch() {
	window.addEventListener("hashchange", () => void show());
	const root = findElement("#item-market-root", true);
	if (!root) return;
	let timer: ReturnType<typeof setTimeout> | undefined;
	new MutationObserver((mutations) => {
		if (mutations.every((m) => (m.target as Element).closest?.(`#${ID}`))) return;
		clearTimeout(timer);
		timer = setTimeout(() => void show(), 400);
	}).observe(root, { childList: true, subtree: true });
}

export default class RisingMarketItemFeature extends Feature {
	constructor() {
		super("Faction market on item pages", "rising");
	}

	override precondition() {
		return getPageStatus().access;
	}

	override isEnabled() {
		return settings.pages.rising.market;
	}

	override async execute() {
		if (shown++) return;
		watch();
		await show();
	}

	override storageKeys() {
		return ["settings.pages.rising.market"];
	}
}
