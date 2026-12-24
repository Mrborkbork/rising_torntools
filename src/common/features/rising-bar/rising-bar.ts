import { elementBuilder } from "@common/utilities/dom/dom";
import { requireContent } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import type { LiveState } from "@features/rising-shared/site";
import { getLiveState, hitNext, siteUrl } from "@features/rising-shared/site-client";
import { getLiveRows, isChainRunning } from "./live-rows";
import styles from "./rising-bar.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const POLL_LIVE = TO_MILLIS.SECONDS * 20;
const POLL_QUIET = TO_MILLIS.MINUTES;

let state: LiveState = { chain: null, war: null };
let askedAt = 0;
let bar: HTMLElement | null = null;
let rows: HTMLElement;
let hitButton: HTMLButtonElement;
let ticker: ReturnType<typeof setInterval> | undefined;

function buildBar() {
	rows = elementBuilder({ type: "div", style: { display: "contents" } });
	hitButton = elementBuilder({
		type: "button",
		class: sharedStyles.button,
		text: "Hit next",
		attributes: { type: "button", title: "Open the best free chain target from the faction site" },
		events: { click: () => void hitNext(hitButton) },
	});

	return elementBuilder({ type: "div", id: "tt-rising-bar", class: styles.bar, children: [rows, hitButton] });
}

async function tick() {
	if (!settings.pages.rising.bar) {
		bar!.hidden = true;
		return;
	}
	if (document.visibilityState !== "visible") return;

	const wait = state.chain || state.war ? POLL_LIVE : POLL_QUIET;
	if (Date.now() - askedAt >= wait) {
		askedAt = Date.now();
		const answer = await getLiveState();
		if (answer.ok) state = answer.data;
	}

	await draw();
}

async function draw() {
	const live = getLiveRows(state, Date.now());

	bar!.hidden = live.length === 0;
	hitButton.hidden = !isChainRunning(state, Date.now());
	rows.replaceChildren(
		...live.map(({ label, value, href, urgent }) =>
			elementBuilder({
				type: "a",
				class: [styles.row, urgent ? styles.urgent : ""],
				href: siteUrl(href),
				attributes: { target: "_blank", rel: "noopener noreferrer" },
				children: [label, elementBuilder({ type: "b", text: value })],
			}),
		),
	);

	// Torn swaps the page content without a reload on some pages.
	if (live.length && !bar!.isConnected) (await requireContent()).prepend(bar!);
}

export default class RisingBarFeature extends Feature {
	constructor() {
		super("War and Chain Bar", "rising");
	}

	override isEnabled() {
		return settings.pages.rising.bar;
	}

	override async execute() {
		bar ??= buildBar();
		(await requireContent()).prepend(bar);

		await tick();
		ticker ??= setInterval(() => void tick().catch(() => {}), TO_MILLIS.SECONDS);
	}

	override requiresScreenInformation() {
		return false;
	}
}
