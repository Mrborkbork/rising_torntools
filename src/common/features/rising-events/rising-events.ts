import { createContainer } from "@common/utilities/dom/containers";
import { checkDevice, elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { settings } from "@common/utilities/storage/database";
import { isPageWithSidebar } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import { allowedAnywhere, boxPlace } from "@features/rising-box/rising-box";
import type { ComingUp, SiteAnswer } from "@features/rising-shared/site";
import { getComingUp, siteUrl } from "@features/rising-shared/site-client";
import { eventTime } from "./event-times";
import styles from "./rising-events.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const ASK_EVERY = TO_MILLIS.MINUTES * 5;

let ticker: ReturnType<typeof setInterval> | undefined;

const link = (text: string, href: string, className: string) =>
	elementBuilder({ type: "a", class: className, href: siteUrl(href), text, attributes: { target: "_blank", rel: "noopener noreferrer" } });

function draw(list: HTMLElement, answer: SiteAnswer<{ events: ComingUp[] }>) {
	if (!answer.ok) return list.replaceChildren(elementBuilder({ type: "p", text: answer.error }));

	const now = Date.now();
	const rows = answer.data.events.flatMap((event) => {
		const time = eventTime(event, now);
		if (!time) return [];

		const row = link(event.title, event.href, styles.event);
		row.dataset.state = time.state;
		if (event.yours) row.dataset.yours = "";
		row.append(elementBuilder({ type: "span", text: time.text }));
		return [row];
	});
	list.replaceChildren(
		...(rows.length ? rows : [elementBuilder({ type: "p", text: "Nothing planned in the next two weeks." })]),
		link("Full calendar", "/calendar", sharedStyles.link),
	);
}

async function showEvents() {
	const { container, content } = createContainer("Coming up", { id: "risingEvents", ...(await boxPlace()) });
	// Under what needs doing. When that box comes later, it moves this one down itself.
	findElement("#risingBox", true)?.after(container);
	const list = elementBuilder({ type: "div", class: styles.events, children: [elementBuilder({ type: "p", text: "Loading…" })] });
	content.appendChild(list);

	let askedAt = Date.now();
	let answer = await getComingUp();
	draw(list, answer);

	clearInterval(ticker);
	ticker = setInterval(async () => {
		if (document.hidden) return;
		if (Date.now() - askedAt >= ASK_EVERY) {
			askedAt = Date.now();
			const next = await getComingUp();
			// Better the last list than an error in its place.
			if (next.ok || !answer.ok) answer = next;
		}
		draw(list, answer);
	}, TO_MILLIS.MINUTES);
}

export default class RisingEventsFeature extends Feature {
	constructor() {
		super("Coming Up", "rising");
	}

	override precondition() {
		return allowedAnywhere() || isPageWithSidebar();
	}

	override async requirements() {
		return allowedAnywhere() || (await checkDevice()).hasSidebar || "Not supported on mobiles or tablets!";
	}

	override isEnabled() {
		return settings.pages.rising.events;
	}

	override async execute() {
		await showEvents();
	}
}
