import { createContainer } from "@common/utilities/dom/containers";
import { checkDevice, elementBuilder, findParent } from "@common/utilities/dom/dom";
import { findElement, findElementWithText } from "@common/utilities/dom/find-elements";
import { requireSidebar } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { isPageWithSidebar } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import { getNeeds, hitNext, siteUrl } from "@features/rising-shared/site-client";
import type { Need } from "@/membership/faction-site";
import { isUpdateAvailable } from "@/membership/membership";
import { getMembershipLink } from "@/membership/membership-storage";
import styles from "./rising-box.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const REFRESH = TO_MILLIS.MINUTES * 5;

let ticker: ReturnType<typeof setInterval> | undefined;

function buildNeed({ tone, text, href, action }: Omit<Need, "id">) {
	return elementBuilder({
		type: "a",
		class: styles.need,
		href: siteUrl(href),
		text,
		dataset: { tone },
		attributes: { target: "_blank", rel: "noopener noreferrer", title: action },
	});
}

async function showBox() {
	await requireSidebar();

	const { content } = createContainer("The Rising", {
		id: "risingBox",
		applyRounding: false,
		contentBackground: false,
		compact: true,
		previousElement:
			findParent(findElementWithText("h2", "Information", true), { partialClass: "sidebar-block_" }) ??
			findElement("#sidebar [class*='accountLinksWrap___']"),
	});

	const needs = elementBuilder({ type: "div", children: [elementBuilder({ type: "p", class: styles.quiet, text: "Loading…" })] });
	const hitButton: HTMLButtonElement = elementBuilder({
		type: "button",
		class: sharedStyles.button,
		text: "Hit next",
		attributes: { type: "button", title: "Open the best free chain target from the faction site" },
		events: { click: () => void hitNext(hitButton) },
	});
	content.appendChild(
		elementBuilder({
			type: "div",
			class: styles.box,
			children: [needs, elementBuilder({ type: "div", class: styles.actions, children: [hitButton] })],
		}),
	);

	await refresh(needs);
	clearInterval(ticker);
	ticker = setInterval(() => {
		if (document.visibilityState === "visible") void refresh(needs).catch(() => {});
	}, REFRESH);
}

async function refresh(needs: HTMLElement) {
	const [answer, link] = await Promise.all([getNeeds(), getMembershipLink()]);

	const lines: HTMLElement[] = [];
	if (isUpdateAvailable(link)) {
		lines.push(buildNeed({ tone: "warn", text: "A new version of this extension is ready", href: "/extension", action: "Download it" }));
	}
	if (answer.ok) lines.push(...answer.data.needs.map(buildNeed));
	else lines.push(elementBuilder({ type: "p", class: styles.quiet, text: answer.error }));

	needs.replaceChildren(...(lines.length ? lines : [elementBuilder({ type: "p", class: styles.quiet, text: "Nothing needs you right now." })]));
}

export default class RisingBoxFeature extends Feature {
	constructor() {
		super("Rising Box", "rising");
	}

	override precondition() {
		return isPageWithSidebar();
	}

	override async requirements() {
		if (!(await checkDevice()).hasSidebar) return "Not supported on mobiles or tablets!";

		return true;
	}

	override isEnabled() {
		return settings.pages.rising.box;
	}

	override async execute() {
		await showBox();
	}
}
