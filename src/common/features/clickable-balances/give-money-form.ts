import { findElement } from "@common/utilities/dom/find-elements";
import { logger } from "@common/utilities/logging/logger";
import { updateReactInput } from "@common/utilities/torn";

export function moneyRootElement() {
	return findElement("#faction-give-to-user-root [class*='money___']", true);
}

/** Fills in Torn's own form. It never presses the button: the player checks it and does that. Returns whether the form was there to fill. */
export function fillGiveMoney(user: string, amount: number, activeMember = true): boolean {
	const moneyRoot = moneyRootElement();
	if (!moneyRoot) {
		logger.to("remote").warn("Failed to fill the balance because we didn't find the money root.");
		logger.to("local").warn(`Failed to fill the balance for ${user} with ${amount} because we didn't find the money root.`);
		return false;
	}

	const moneyInput = findElement<HTMLInputElement>(".input-money:not([type='hidden'])", moneyRoot, true);
	if (!moneyInput) {
		logger.to("remote").warn("Failed to fill the balance because we didn't find the money input.");
		logger.to("local").warn(`Failed to fill the balance for ${user} with ${amount} because we didn't find the money input.`);
		return false;
	}

	const userInput = findElement<HTMLInputElement>("[class*='userAutocomplete___']", moneyRoot, true);
	if (!userInput) {
		logger.to("remote").warn("Failed to fill the balance because we didn't find the user input.");
		logger.to("local").warn(`Failed to fill the balance for ${user} with ${amount} because we didn't find the user input.`);
		return false;
	}

	findElement("[class*='userAutocomplete___']", moneyRoot, true)?.classList.toggle("error", !activeMember);

	updateReactInput(moneyInput, amount.toString());
	updateReactInput(userInput, user);
	// Updating the input opens the autocomplete modal, close it immediately.
	userInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));

	return true;
}
