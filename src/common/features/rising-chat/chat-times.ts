import { findAllElements, findElement } from "@common/utilities/dom/find-elements";
import { SELECTOR_CHAT_ROOT, SELECTOR_CHAT_V3__MESSAGE } from "@common/utilities/dom/selectors/chat-selectors";

/** React keeps two copies of everything and swaps them. The one in use is the one whose children include what we came from. */
function parentInUse(node: any): any {
	const parent = node.return;
	if (!parent?.alternate) return parent;

	for (let child = parent.child; child; child = child.sibling) if (child === node) return parent;
	return parent.alternate;
}

/** Torn sends the time of each message but doesn't show it. Only a script in the page itself can see it. */
export function timeOf(message: any): number | null {
	const keys = Object.keys(message);
	let node = message[keys.find((key) => key.startsWith("__reactFiber$")) ?? ""];
	const drawnWith = message[keys.find((key) => key.startsWith("__reactProps$")) ?? ""];
	if (node?.alternate && node.memoizedProps !== drawnWith && node.alternate.memoizedProps === drawnWith) node = node.alternate;

	for (let depth = 0; node && depth < 6; depth++, node = parentInUse(node)) {
		const props = node.memoizedProps;
		const m = props?.message;
		// Chat 3.1 moved off Sendbird, so the field may be named differently from before. Whichever holds a real time wins.
		const time = [m?.time, m?.timestamp, m?.createdAt, m?.created_at, m?.sentAt, m?.sent_at, props?.time, props?.timestamp, props?.createdAt].find(
			(v) => typeof v === "number" && v > 1e9,
		);
		if (typeof time === "number" && time > 1e9) return time > 1e12 ? time : time * 1000;
	}
	return null;
}

/** Leaves the time on each message, for the chat tools to read. Messages are reused while scrolling, so they are always read again. */
export function injectChatTimes() {
	const root = findElement(SELECTOR_CHAT_ROOT, true);
	if (!root) return;

	const stamp = () => {
		for (const message of findAllElements(SELECTOR_CHAT_V3__MESSAGE, root)) {
			const time = String(timeOf(message) ?? "");
			if ((message.dataset.risingTime ?? "") !== time) message.dataset.risingTime = time;
		}
	};
	new MutationObserver(stamp).observe(root, { childList: true, characterData: true, subtree: true });
	stamp();
}
