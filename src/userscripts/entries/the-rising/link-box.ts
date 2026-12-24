import { RUNTIME_INFORMATION } from "@common/utilities/context";
import { createContainer } from "@common/utilities/dom/containers";
import { elementBuilder } from "@common/utilities/dom/dom";
import { requireContent } from "@common/utilities/dom/requires";
import { siteUrl } from "@features/rising-shared/site-client";
import { askPhone, setPhoneLink } from "./phone-site";
import styles from "./link-box.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

/** Shown until the player has pasted the code their account page gave them. */
export async function showLinkBox() {
	const page = await requireContent();
	const { content } = createContainer("The Rising", { id: "risingLink", nextElement: page.firstElementChild!, spacer: true });

	const code = elementBuilder({
		type: "input",
		attributes: { type: "text", placeholder: "Phone code", "aria-label": "Phone code", autocomplete: "off", autocapitalize: "off", spellcheck: "false" },
	});
	const button: HTMLButtonElement = elementBuilder({ type: "button", class: sharedStyles.button, text: "Link", attributes: { type: "submit" } });
	const status = elementBuilder({ type: "p", attributes: { role: "status" } });

	content.appendChild(
		elementBuilder({
			type: "div",
			class: styles.link,
			children: [
				elementBuilder({
					type: "p",
					children: [
						"Paste your phone code to turn on the faction tools. Get one on ",
						elementBuilder({
							type: "a",
							href: siteUrl("/extension#phone"),
							text: "the faction site",
							attributes: { target: "_blank", rel: "noopener noreferrer" },
						}),
						".",
					],
				}),
				elementBuilder({
					type: "form",
					children: [code, button],
					events: {
						submit: (event) => {
							event.preventDefault();
							void link();
						},
					},
				}),
				status,
			],
		}),
	);

	async function link() {
		const token = code.value.trim();
		if (!token) return;

		button.disabled = true;
		status.textContent = "Linking…";
		const answer = await askPhone(token, "");
		button.disabled = false;

		if (!answer.ok) {
			status.textContent = answer.status === 401 ? "That code didn't work. Make a new one on the faction site and copy all of it." : answer.error;
			return;
		}

		await setPhoneLink({ token, name: answer.data.name, release: answer.data.release, checkedAt: Date.now() });
		status.textContent = `Linked as ${answer.data.name}.`;
		RUNTIME_INFORMATION.reloadWindow();
	}
}
