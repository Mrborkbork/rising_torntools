import { createContainer } from "@common/utilities/dom/containers";
import { checkDevice, elementBuilder, findParent } from "@common/utilities/dom/dom";
import { findElement, findElementWithText } from "@common/utilities/dom/find-elements";
import { requireContent, requireSidebar } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { isPageWithSidebar } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import { RISING_HOST } from "@features/rising-shared/site";
import type { Need } from "@features/rising-shared/site";
import { getNeeds, getRevives, hitNext, postRevive, profileUrl, sendProblem, siteUrl } from "@features/rising-shared/site-client";
import styles from "./rising-box.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const REFRESH = TO_MILLIS.MINUTES * 5;

let anywhere = false;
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

/** Also shows the box where there is no sidebar, on top of the page. Call it before the feature starts. */
export function allowBoxAnywhere() {
	anywhere = true;
}

export const allowedAnywhere = () => anywhere;

/** Where our boxes go: in the sidebar, or on top of the page on a phone. Under the box with the given id, if that is there already. */
export async function boxPlace(under?: string) {
	const { hasSidebar } = await checkDevice();
	const page = anywhere && !hasSidebar ? await requireContent() : null;
	if (!page) await requireSidebar();

	const above = under ? findElement(`#${under}`, true) : null;
	if (page) return { spacer: true, ...(above ? { previousElement: above } : { nextElement: page.firstElementChild! }) };
	return {
		applyRounding: false,
		contentBackground: false,
		compact: true,
		previousElement:
			above ??
			findParent(findElementWithText("h2", "Information", true), { partialClass: "sidebar-block_" }) ??
			findElement("#sidebar [class*='accountLinksWrap___']"),
	};
}

/** Who needs a revive, for members who said they can give one. */
async function buildRevives(): Promise<HTMLElement[]> {
	const answer = await getRevives();
	if (!answer.ok) return [];

	return answer.data.others
		.filter(({ reviver, yours }) => !reviver || yours)
		.map(({ id, memberId, name, yours }) => {
			const row = elementBuilder({
				type: "div",
				class: styles.need,
				dataset: { tone: "bad" },
				children: [elementBuilder({ type: "a", href: profileUrl(memberId), text: name }), yours ? " is waiting for your revive" : " needs a revive "],
			});
			if (!yours) {
				const take: HTMLButtonElement = elementBuilder({
					type: "button",
					class: sharedStyles.link,
					text: "I'll do it",
					attributes: { type: "button" },
					events: {
						click: async () => {
							take.disabled = true;
							const taken = await postRevive({ action: "claim", id });
							row.lastChild!.previousSibling!.textContent = ": ";
							take.replaceWith(taken.ok ? (taken.data.message ?? "") : taken.error);
						},
					},
				});
				row.appendChild(take);
			}
			return row;
		});
}

function buildReport() {
	const text = elementBuilder({
		type: "textarea",
		attributes: { rows: "3", maxlength: "1000", "aria-label": "What went wrong?", placeholder: "What went wrong?" },
	});
	const status = elementBuilder({
		type: "p",
		class: styles.quiet,
		text: "Goes to leadership, with this page's address and any errors we noticed.",
		attributes: { role: "status" },
	});
	const send: HTMLButtonElement = elementBuilder({
		type: "button",
		class: sharedStyles.button,
		text: "Send",
		attributes: { type: "button" },
		events: {
			click: async () => {
				if (!text.value.trim()) {
					status.textContent = "Say what went wrong first.";
					return;
				}
				send.disabled = true;
				status.textContent = "Sending…";
				const answer = await sendProblem(text.value);
				status.textContent = answer.ok ? answer.data.message : answer.error;
				if (answer.ok) text.value = "";
				send.disabled = false;
			},
		},
	});

	return elementBuilder({
		type: "details",
		class: styles.report,
		children: [elementBuilder({ type: "summary", text: "Report a problem" }), text, status, send],
	});
}

async function showBox() {
	const { container, content } = createContainer("The Rising", { id: "risingBox", ...(await boxPlace()) });
	// What needs doing comes before what is coming up, whichever was ready first.
	const events = findElement("#risingEvents", true);
	if (events) container.after(events);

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
			children: [needs, elementBuilder({ type: "div", class: styles.actions, children: [hitButton] }), buildReport()],
		}),
	);

	await refresh(needs);
	clearInterval(ticker);
	ticker = setInterval(() => {
		if (document.visibilityState === "visible") void refresh(needs).catch(() => {});
	}, REFRESH);
}

async function refresh(needs: HTMLElement) {
	const [answer, notice] = await Promise.all([getNeeds(), RISING_HOST.updateNotice()]);

	const lines: HTMLElement[] = [];
	if (notice) lines.push(buildNeed({ tone: "warn", href: "/extension", ...notice }));
	if (answer.ok) {
		// The site only says that someone needs a revive; the names come with a button.
		if (answer.data.needs.some(({ id }) => id === "revive")) lines.push(...(await buildRevives()));
		lines.push(...answer.data.needs.filter(({ id }) => id !== "revive").map(buildNeed));
	} else lines.push(elementBuilder({ type: "p", class: styles.quiet, text: answer.error }));

	needs.replaceChildren(...(lines.length ? lines : [elementBuilder({ type: "p", class: styles.quiet, text: "Nothing needs you right now." })]));
}

export default class RisingBoxFeature extends Feature {
	constructor() {
		super("Rising Box", "rising");
	}

	override precondition() {
		return anywhere || isPageWithSidebar();
	}

	override async requirements() {
		if (!anywhere && !(await checkDevice()).hasSidebar) return "Not supported on mobiles or tablets!";

		return true;
	}

	override isEnabled() {
		return settings.pages.rising.box;
	}

	override async execute() {
		await showBox();
	}
}
