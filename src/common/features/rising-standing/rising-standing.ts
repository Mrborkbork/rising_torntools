import { createContainer } from "@common/utilities/dom/containers";
import { checkDevice, elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { settings } from "@common/utilities/storage/database";
import { isPageWithSidebar } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import { allowedAnywhere, boxPlace } from "@features/rising-box/rising-box";
import { getCrimeSlots, getStanding, siteUrl } from "@features/rising-shared/site-client";
import { ordinal, seasonLine, standardsTone } from "./standing-text";
import styles from "./rising-standing.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const ASK_EVERY = TO_MILLIS.MINUTES * 5;

let ticker: ReturnType<typeof setInterval> | undefined;

function row(title: string, detail: string, href: string, tone?: string) {
	const link = elementBuilder({
		type: "a",
		class: styles.row,
		href: siteUrl(href),
		text: title,
		attributes: { target: "_blank", rel: "noopener noreferrer" },
	});
	if (tone) link.dataset.tone = tone;
	if (detail) link.append(elementBuilder({ type: "span", text: detail }));
	return link;
}

async function build(): Promise<HTMLElement[]> {
	const [standing, crime] = await Promise.all([getStanding(), getCrimeSlots()]);
	if (!standing.ok) return [elementBuilder({ type: "p", text: standing.error })];

	const { season, standards, boards } = standing.data;
	const rows: HTMLElement[] = [];

	if (season) rows.push(row("Season", seasonLine(season), "/season"));

	if (standards.length) {
		const behind = standards.filter((s) => s.state === "behind");
		rows.push(
			row(
				behind.length ? `Standards: ${behind.length} behind` : "Standards: on track",
				(behind.length ? behind : standards).map((s) => `${s.label}: ${s.stateText}`).join(" · "),
				"/progress",
				standardsTone(standards),
			),
		);
	}

	if (boards.length) {
		const best = [...boards].sort((a, b) => a.place / a.of - b.place / b.of).slice(0, 3);
		rows.push(row("This week's leaderboards", best.map((b) => `${b.emoji} ${b.label}: ${ordinal(b.place)} of ${b.of}`).join(" · "), "/leaderboard"));
	}

	if (crime.ok) {
		const { current, mine, openSlots } = crime.data;
		if (mine)
			rows.push(row("Organised crime", `${mine.crime}: ${mine.open ? `${mine.open} ${mine.open === 1 ? "slot" : "slots"} still open` : "full"}`, "/oc"));
		else if (openSlots > 0) rows.push(row("Organised crime", `${openSlots} open ${openSlots === 1 ? "slot" : "slots"} that suit you`, "/oc", "warn"));
		else if (current) rows.push(row("Organised crime", current, "/oc"));
	}

	return rows.length ? rows : [elementBuilder({ type: "p", text: "Nothing to show yet." })];
}

async function showStanding() {
	const { container, content } = createContainer("Your standing", { id: "risingStanding", ...(await boxPlace()) });
	// Under "Coming up" when it is there, else under the Rising box.
	(findElement("#risingEvents", true) ?? findElement("#risingBox", true))?.after(container);

	const list = elementBuilder({ type: "div", class: styles.box, children: [elementBuilder({ type: "p", text: "Loading…" })] });
	content.appendChild(list);
	const fill = async () => {
		const rows = await build();
		list.replaceChildren(
			...rows,
			elementBuilder({
				type: "a",
				class: sharedStyles.link,
				href: siteUrl("/progress"),
				text: "Full progress",
				attributes: { target: "_blank", rel: "noopener noreferrer" },
			}),
		);
	};
	await fill();

	clearInterval(ticker);
	ticker = setInterval(() => {
		if (!document.hidden) void fill();
	}, ASK_EVERY);
}

export default class RisingStandingFeature extends Feature {
	constructor() {
		super("Your standing", "rising");
	}

	override precondition() {
		return allowedAnywhere() || isPageWithSidebar();
	}

	override async requirements() {
		return allowedAnywhere() || (await checkDevice()).hasSidebar || "Not supported on mobiles or tablets!";
	}

	override isEnabled() {
		return settings.pages.rising.standing;
	}

	override async execute() {
		await showStanding();
	}

	override storageKeys() {
		return ["settings.pages.rising.standing"];
	}
}
