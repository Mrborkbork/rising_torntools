import { isInternalFaction } from "@common/pages/factions-page";
import { getHashParameters, isHTMLElement } from "@common/utilities/dom/dom";
import { findAllElements, findElement } from "@common/utilities/dom/find-elements";
import { addCustomListener, EVENT_CHANNELS } from "@common/utilities/events";
import { convertToNumber } from "@common/utilities/formatting";
import { settings } from "@common/utilities/storage/database";
import { getPageStatus, getUsername } from "@common/utilities/torn";
import { Feature } from "@features/feature";
import { fillGiveMoney } from "./give-money-form";
import styles from "./clickable-balances.module.css";

function initialiseListeners() {
	addCustomListener(EVENT_CHANNELS.FACTION_GIVE_TO_USER_PAGE, makeBalancesClickable);
}

function makeBalancesClickable() {
	findAllElements(
		`#faction-give-to-user-root [class*='money___'] [class*='userListWrap___'] [class*='listItem___']:not(.${styles.clickableBalanceWrapper})`,
	).forEach((row) => {
		const balanceElement = findElement("[class*='editBalanceWrap___']", row, true);
		if (!balanceElement) return;

		row.classList.add(styles.clickableBalanceWrapper);
		balanceElement.classList.add(styles.clickableBalance);
		balanceElement.addEventListener("click", fillClickedBalance);
	});
}

function fillClickedBalance(event: MouseEvent) {
	const balanceElement = event.currentTarget!;
	if (!isHTMLElement(balanceElement)) return;

	const row = balanceElement.closest("li");
	if (!row) return;

	const user = getUsername(row);
	const balance = convertToNumber(balanceElement.textContent);
	const activeMember = !findElement("[class*='inactive___']", row, true);

	fillGiveMoney(user.combined, balance, activeMember);
}

export default class ClickableBalancesFeature extends Feature {
	constructor() {
		super("Clickable Balances", "faction");
	}

	override precondition() {
		return getPageStatus().access && isInternalFaction;
	}

	override isEnabled() {
		return settings.pages.faction.clickableBalances;
	}

	override initialise() {
		initialiseListeners();
	}

	override execute() {
		const params = getHashParameters();
		if (params.get("tab") !== "controls") return;
		if (params.has("option") && params.get("option") !== "give-to-user") return;

		makeBalancesClickable();
	}

	override storageKeys() {
		return ["settings.pages.faction.clickableBalances"];
	}
}
