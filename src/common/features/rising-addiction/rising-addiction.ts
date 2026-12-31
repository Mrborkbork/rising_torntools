import { addInformationSection, checkDevice, elementBuilder, showInformationSection } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireSidebar } from "@common/utilities/dom/requires";
import { settings } from "@common/utilities/storage/database";
import { isPageWithSidebar } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import { getAddiction, siteUrl } from "@features/rising-shared/site-client";
import { addictionText, addictionTitle } from "./addiction-text";
import styles from "./rising-addiction.module.css";

const ID = "risingAddiction";

async function showAddiction() {
	await requireSidebar();
	const old = findElement(`#${ID}`, true);
	if (!settings.pages.rising.addiction) return old?.remove();
	const answer = await getAddiction();
	if (!answer.ok || !answer.data.known) return old?.remove();
	const a = answer.data;

	await addInformationSection();
	showInformationSection();

	const value = elementBuilder({ type: "span", class: styles.value, text: addictionText(a), dataset: { level: a.level } });
	const section = elementBuilder({
		type: "section",
		id: ID,
		attributes: { title: addictionTitle(a) },
		children: [
			elementBuilder({
				type: "a",
				class: "title",
				text: "Addiction (est.): ",
				href: siteUrl("/addiction"),
				attributes: { target: "_blank", rel: "noopener noreferrer" },
			}),
			value,
		],
		style: { order: "5" },
	});
	if (old) old.replaceWith(section);
	else findElement(".tt-sidebar-information").appendChild(section);
}

export default class RisingAddictionFeature extends Feature {
	constructor() {
		super("Addiction Estimate", "rising");
	}

	override precondition() {
		return isPageWithSidebar();
	}

	override async requirements() {
		if (!(await checkDevice()).hasSidebar) return "Not supported on mobiles or tablets!";
		return true;
	}

	override isEnabled() {
		return settings.pages.rising.addiction;
	}

	override initialise() {
		setInterval(() => !document.hidden && void showAddiction(), TO_MILLIS.MINUTES * 10);
	}

	override async execute() {
		await showAddiction();
	}

	override requiresScreenInformation() {
		return false;
	}

	override storageKeys() {
		return ["settings.pages.rising.addiction"];
	}
}
