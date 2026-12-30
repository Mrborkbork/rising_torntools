import { appendToBuildProfileTitleBar } from "@common/pages/profile-page";
import { elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElementOptionally } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { getPage, getPageStatus } from "@common/utilities/torn";
import { Feature } from "@features/feature";
import { getWanted } from "@features/rising-shared/site-client";
import { wantedLine } from "./wanted-text";
import styles from "./rising-wanted.module.css";

const ID = "risingWanted";

function targetId(): number | null {
	const params = new URL(location.href).searchParams;
	const id = Number(getPage() === "attack" ? params.get("user2ID") : params.get("XID"));
	return Number.isInteger(id) && id > 0 ? id : null;
}

async function showWanted() {
	const id = targetId();
	if (!id || findElement(`#${ID}`, true)) return;

	const answer = await getWanted(id);
	if (!answer.ok) return;
	const player = answer.data.players.find((p) => p.id === id);
	if (!player || findElement(`#${ID}`, true)) return;

	const flag = elementBuilder({ type: "span", id: ID, class: styles.flag, text: wantedLine(player), dataset: { severity: player.severity } });
	flag.title = player.summary;

	if (getPage() === "attack") {
		const title = await requireElementOptionally("[class*='topSection___']");
		title?.insertAdjacentElement("afterend", flag);
	} else {
		appendToBuildProfileTitleBar(flag);
	}
}

export default class RisingWantedFeature extends Feature {
	constructor() {
		super("Most Wanted flag", "rising");
	}

	override precondition() {
		return getPageStatus().access;
	}

	override isEnabled() {
		return settings.pages.rising.wanted;
	}

	override async execute() {
		await showWanted();
	}

	override storageKeys() {
		return ["settings.pages.rising.wanted"];
	}
}
