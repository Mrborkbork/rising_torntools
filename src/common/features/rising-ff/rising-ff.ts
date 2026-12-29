import { appendToBuildProfileTitleBar } from "@common/pages/profile-page";
import { elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElementOptionally } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { getPage, getPageStatus } from "@common/utilities/torn";
import { Feature } from "@features/feature";
import type { FFEstimate } from "@features/rising-shared/site";
import { getFF } from "@features/rising-shared/site-client";
import { ffCells, ffExplanation, ffLine } from "./ff-line";
import styles from "./rising-ff.module.css";

const ID = "risingFF";

/** The player on this page: the attack page has it in the address, a profile has it as XID. */
function targetId(): number | null {
	const params = new URL(location.href).searchParams;
	const id = Number(getPage() === "attack" ? params.get("user2ID") : params.get("XID"));
	return Number.isInteger(id) && id > 0 ? id : null;
}

/** A small table under the profile's action buttons, in the style of the big stat scripts. */
function buildTable(player: FFEstimate, explanation: string): HTMLElement {
	const c = ffCells(player);
	const table = elementBuilder({ type: "table", id: ID, class: styles.table });
	table.title = `${explanation}\n${ffLine(player)}`;
	const head = elementBuilder({ type: "tr" });
	for (const h of ["Score", "% You", "FF", "Source", "Info"]) head.appendChild(elementBuilder({ type: "th", text: h }));
	const row = elementBuilder({ type: "tr" });
	const colour = styles[c.kind] ?? "";
	for (const [text, cls] of [
		[c.score, `${styles.cell} ${colour}`],
		[c.you, `${styles.cell} ${colour}`],
		[c.ff, `${styles.cell} ${colour}`],
		[c.source, ""],
		[c.when, ""],
	] as const) {
		row.appendChild(elementBuilder({ type: "td", class: cls.trim(), text }));
	}
	table.append(head, row);
	return table;
}

async function showFF() {
	const id = targetId();
	if (!id || findElement(`#${ID}`, true)) return;

	const answer = await getFF(id);
	if (!answer.ok) return;
	const player = answer.data.players.find((p) => p.id === id);
	if (!player || findElement(`#${ID}`, true)) return;

	const line = elementBuilder({ type: "span", id: ID, class: styles.line, text: ffLine(player) });
	line.title = ffExplanation(player);

	if (getPage() === "attack") {
		const title = await requireElementOptionally("[class*='topSection___']");
		title?.insertAdjacentElement("afterend", line);
	} else {
		const buttons = findElement(".profile-right-wrapper > .profile-action .profile-buttons", true);
		if (buttons) buttons.insertAdjacentElement("afterend", buildTable(player, line.title));
		else appendToBuildProfileTitleBar(line);
	}
}

export default class RisingFFFeature extends Feature {
	constructor() {
		super("Fair Fight from our fights", "rising");
	}

	override precondition() {
		return getPageStatus().access;
	}

	override isEnabled() {
		return settings.pages.rising.fairFight;
	}

	override async execute() {
		await showFF();
	}

	override storageKeys() {
		return ["settings.pages.rising.fairFight"];
	}
}
