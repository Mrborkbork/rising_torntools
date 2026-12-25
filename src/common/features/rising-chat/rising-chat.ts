import { SCRIPT_INJECTOR, ttStorage } from "@common/utilities/context";
import { elementBuilder } from "@common/utilities/dom/dom";
import { findAllElements, findElement } from "@common/utilities/dom/find-elements";
import { requireChatsLoaded } from "@common/utilities/dom/requires";
import {
	SELECTOR_CHAT_ROOT,
	SELECTOR_CHAT_V3__BOX,
	SELECTOR_CHAT_V3__BOX_SCROLLER,
	SELECTOR_CHAT_V3__MESSAGE,
	SELECTOR_CHAT_V3__MESSAGE_SELF,
	SELECTOR_CHAT_V3__MESSAGE_SENDER,
	SELECTOR_CHAT_V3__VARIOUS_ROOT,
} from "@common/utilities/dom/selectors/chat-selectors";
import { localdata, settings } from "@common/utilities/storage/database";
import { is2FACheckPage } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import type { ChatMember, ChatRoster } from "@features/rising-shared/site";
import { getChatRoster, profileUrl } from "@features/rising-shared/site-client";
import { ago, byPresence, mentions, messageId, placeOf, presenceOf, suggest, tornTime, typedMention } from "./chat-members";
import type { Presence } from "./chat-members";
import styles from "./rising-chat.module.css";

const FACTION_CHAT = "[id^='faction-'], #faction";
const ASK_EVERY = TO_MILLIS.MINUTES;
const REMEMBER_DISMISSED = 50;

interface Mention {
	id: number;
	/** Where it was in the chat, for when Torn has taken it off the page again. */
	top: number;
}

interface Strip {
	element: HTMLElement;
	count: HTMLButtonElement;
	mentions: HTMLElement;
	mentionText: HTMLElement;
	found: Mention[];
	current: number;
}

type Person = ChatMember & { presence: Presence };

let roster: ChatRoster | null = null;
let askedAt = 0;
let trouble: string | null = null;
let panel: { element: HTMLElement; owner: HTMLElement; close: () => void } | null = null;
let waiting = false;
const strips = new WeakMap<HTMLElement, Strip>();
const lastSpoke = new Map<number, number>();
const listening = new WeakSet<HTMLTextAreaElement>();

const wanted = () => settings.pages.rising;
const needsRoster = () => wanted().chatStatus || wanted().chatMembers || wanted().chatMentions;

function setMark(element: HTMLElement, name: string, value: string | null) {
	if (value === null) {
		if (name in element.dataset) delete element.dataset[name];
	} else if (element.dataset[name] !== value) element.dataset[name] = value;
}

function people(): Person[] {
	const now = Date.now();
	const checkedAt = roster?.checkedAt ? Date.parse(roster.checkedAt) : null;
	return (roster?.members ?? []).map((member) => ({ ...member, presence: presenceOf(member, now, checkedAt, lastSpoke.get(member.id) ?? null) }));
}

const describe = (person: Person) =>
	[person.presence === "unknown" ? null : person.presence[0].toUpperCase() + person.presence.slice(1), person.position, person.about ?? person.state]
		.filter((part) => part && part !== "Okay")
		.join(" · ");

const factionChats = () =>
	findAllElements(`${SELECTOR_CHAT_ROOT} ${SELECTOR_CHAT_V3__BOX}`).filter(
		(chat) => findElement(FACTION_CHAT, chat, true) && findElement(SELECTOR_CHAT_V3__BOX_SCROLLER, chat, true),
	);

/** Torn redraws the chat constantly, so everything is worked out again from what is on the page, at most ten times a second. */
function refreshSoon() {
	if (waiting) return;
	waiting = true;
	setTimeout(() => {
		waiting = false;
		refresh();
	}, 100);
}

function refresh() {
	if (panel && !panel.owner.isConnected) panel.close();

	const chats = factionChats();
	if (!chats.length) return;
	void askRoster();

	for (const chat of chats) {
		const messages = readMessages(chat);
		const everyone = new Map(people().map((person) => [person.id, person]));
		for (const { sender, senderId } of messages) if (sender) markSender(sender, senderId === null ? undefined : everyone.get(senderId));

		const strip = wanted().chatMembers || wanted().chatMentions ? addStrip(chat) : null;
		if (strip) {
			if (wanted().chatMentions) findMentions(chat, strip, messages);
			drawStrip(strip);
		}

		const input = findElement<HTMLTextAreaElement>("textarea", chat, true);
		if (input && wanted().chatMentions && !listening.has(input)) suggestNames(input);
	}
}

async function askRoster() {
	if (!needsRoster() || document.hidden || Date.now() - askedAt < ASK_EVERY) return;
	askedAt = Date.now();

	const answer = await getChatRoster();
	trouble = answer.ok ? null : answer.error;
	if (answer.ok) roster = answer.data;
	refreshSoon();
}

interface Message {
	element: HTMLElement;
	sender: HTMLAnchorElement | null;
	senderId: number | null;
	text: string;
	time: number | null;
}

function readMessages(chat: HTMLElement): Message[] {
	const now = Date.now();
	return findAllElements(SELECTOR_CHAT_V3__MESSAGE, chat).map((element) => {
		const sender = findElement<HTMLAnchorElement>(SELECTOR_CHAT_V3__MESSAGE_SENDER, element, true);
		const mine = !!element.closest(SELECTOR_CHAT_V3__MESSAGE_SELF);
		const linked = Number(sender?.getAttribute("href")?.match(/XID=(\d+)/)?.[1]) || null;
		const senderId = linked ?? (mine ? (roster?.you ?? null) : null);
		const body = findElement("[class*='message___']", element, true);
		const time = Number(element.dataset.risingTime) || null;

		if (senderId !== null && time !== null && time > (lastSpoke.get(senderId) ?? 0)) lastSpoke.set(senderId, time);
		if (body) {
			setMark(body, "risingClock", wanted().chatTimes && time !== null ? tornTime(time, now) : null);
		}
		return { element, sender, senderId, text: body?.textContent ?? "", time };
	});
}

function markSender(sender: HTMLAnchorElement, person: Person | undefined) {
	const shown = wanted().chatStatus ? person : undefined;
	setMark(sender, "risingPresence", shown?.presence ?? null);
	setMark(sender, "risingPlace", shown ? placeOf(shown.state) : null);
	const title = shown ? describe(shown) : "";
	if (sender.title !== title) sender.title = title;
}

// ---------- Mentions ----------

function findMentions(chat: HTMLElement, strip: Strip, messages: Message[]) {
	const me = roster?.members.find(({ id }) => id === roster!.you);
	const scroller = findElement(SELECTOR_CHAT_V3__BOX_SCROLLER, chat);
	const listTop = scroller.getBoundingClientRect().top - scroller.scrollTop;

	for (const { element, senderId, text, time } of messages) {
		const mentioned = !!me && senderId !== me.id && !element.closest(SELECTOR_CHAT_V3__MESSAGE_SELF) && mentions(text, me.name);
		const id = mentioned ? messageId(time, senderId, text) : null;
		setMark(element, "risingMention", id === null ? null : String(id));
		if (id === null || localdata.risingChatDismissed.includes(id)) continue;

		const top = element.getBoundingClientRect().top - listTop;
		const known = strip.found.find((mention) => mention.id === id);
		if (known) known.top = top;
		else {
			strip.found.push({ id, top });
			strip.found.sort((a, b) => a.top - b.top);
			strip.current = strip.found.length;
		}
	}
}

function jump(chat: HTMLElement, strip: Strip, step: number) {
	if (!strip.found.length) return;
	strip.current = (Math.min(strip.current, strip.found.length) + step + strip.found.length) % strip.found.length;

	const { id, top } = strip.found[strip.current];
	const show = () => findElement(`[data-rising-mention="${id}"]`, chat, true)?.scrollIntoView({ block: "center" });
	if (findElement(`[data-rising-mention="${id}"]`, chat, true)) show();
	else {
		const scroller = findElement(SELECTOR_CHAT_V3__BOX_SCROLLER, chat);
		scroller.scrollTop = top - scroller.clientHeight / 2;
		setTimeout(show, 250);
	}
	drawStrip(strip);
}

async function dismiss(strip: Strip) {
	const ids = strip.found.map(({ id }) => id);
	strip.found = [];
	drawStrip(strip);
	await ttStorage.change({ localdata: { risingChatDismissed: [...localdata.risingChatDismissed, ...ids].slice(-REMEMBER_DISMISSED) } });
}

// ---------- The strip above the text box ----------

function addStrip(chat: HTMLElement): Strip | null {
	const existing = strips.get(chat);
	if (existing?.element.isConnected) return existing;

	const footer =
		findElement(`[class*='content___'] > ${SELECTOR_CHAT_V3__VARIOUS_ROOT}:nth-child(2)`, chat, true) ?? findElement("textarea", chat, true)?.parentElement;
	if (!footer) return null;

	const button = (text: string, label: string, click: () => void): HTMLButtonElement =>
		elementBuilder({ type: "button", text, attributes: { type: "button", "aria-label": label, title: label }, events: { click } });

	const count: HTMLButtonElement = elementBuilder({
		type: "button",
		attributes: { type: "button", "aria-expanded": "false" },
		events: { click: () => showMembers(count, findElement<HTMLTextAreaElement>("textarea", chat, true)) },
	});
	const mentionText = elementBuilder({ type: "span", attributes: { role: "status" } });
	const mentionBar = elementBuilder({
		type: "div",
		class: styles.mentions,
		children: [
			mentionText,
			button("↑", "Previous mention", () => jump(chat, strip, -1)),
			button("↓", "Next mention", () => jump(chat, strip, 1)),
			button("×", "Dismiss mentions", () => void dismiss(strip)),
		],
	});
	const element = elementBuilder({ type: "div", class: ["tt-rising-chat", styles.strip], children: [count, mentionBar] });
	const strip: Strip = { element, count, mentions: mentionBar, mentionText, found: existing?.found ?? [], current: existing?.current ?? 0 };
	strips.set(chat, strip);
	drawStrip(strip);
	footer.before(element);
	return strip;
}

function setText(element: HTMLElement, text: string) {
	if (element.textContent !== text) element.textContent = text;
}

function drawStrip(strip: Strip) {
	const everyone = people();
	const here = everyone.filter(({ presence }) => presence === "online").length;
	const known = everyone.some(({ presence }) => presence !== "unknown");
	setText(strip.count, trouble && !roster ? "Members unavailable" : known ? `${here} online` : "Members");
	strip.count.hidden = !wanted().chatMembers;

	const amount = strip.found.length;
	strip.mentions.hidden = amount === 0;
	const place = strip.current < amount ? `${strip.current + 1} of ${amount}` : amount === 1 ? "1 mention" : `${amount} mentions`;
	setText(strip.mentionText, place);
	strip.element.hidden = strip.count.hidden && strip.mentions.hidden;
}

// ---------- Lists that open above the chat ----------

function openPanel(owner: HTMLElement, element: HTMLElement, onClose?: () => void) {
	panel?.close();

	const place = () => {
		const box = (owner.closest<HTMLElement>(SELECTOR_CHAT_V3__BOX) ?? owner).getBoundingClientRect();
		const width = Math.min(Math.max(box.width, 240), window.innerWidth);
		const room = owner.getBoundingClientRect().top - 8;
		Object.assign(element.style, {
			width: `${width}px`,
			left: `${Math.max(0, Math.min(box.left, window.innerWidth - width))}px`,
			bottom: `${window.innerHeight - room - 4}px`,
			maxHeight: `${Math.min(320, room)}px`,
		});
	};
	const outside = (event: Event) => {
		if (!element.contains(event.target as Node) && !owner.contains(event.target as Node)) close();
	};
	const escape = (event: KeyboardEvent) => {
		if (event.key === "Escape") close();
	};
	const close = () => {
		element.remove();
		window.removeEventListener("resize", place);
		document.removeEventListener("pointerdown", outside, true);
		document.removeEventListener("keydown", escape);
		if (panel?.element === element) panel = null;
		onClose?.();
	};

	window.addEventListener("resize", place);
	document.addEventListener("pointerdown", outside, true);
	document.addEventListener("keydown", escape);
	document.body.append(element);
	place();
	panel = { element, owner, close };
}

function personRow(person: Person, type: "a" | "div", detail: string) {
	const row: HTMLElement = elementBuilder({
		type,
		class: styles.person,
		attributes: { title: describe(person) },
		children: [elementBuilder({ type: "span", text: person.name }), elementBuilder({ type: "span", text: detail })],
	});
	setMark(row, "risingPresence", person.presence);
	setMark(row, "risingPlace", placeOf(person.state));
	return row;
}

function showMembers(owner: HTMLButtonElement, input: HTMLTextAreaElement | null) {
	if (panel?.owner === owner) return panel.close();

	const now = Date.now();
	const note =
		roster?.checkedAt && roster.members.length
			? `Checked ${ago(Date.parse(roster.checkedAt), now)}`
			: (trouble ?? "The member list is still loading. Try again in a moment.");
	const rows = people()
		.sort(byPresence)
		.map((person) => {
			const place = placeOf(person.state);
			const where = place && (place === "travel" ? (person.about ?? "Travelling") : place === "hospital" ? "In hospital" : "In jail");
			const row = personRow(person, "a", where ?? (person.presence === "online" || !person.seen ? "" : ago(Date.parse(person.seen), now)));
			row.setAttribute("href", profileUrl(person.id));
			return row;
		});

	openPanel(
		owner,
		elementBuilder({
			type: "div",
			class: styles.panel,
			attributes: { "aria-label": "Faction members" },
			children: [elementBuilder({ type: "p", text: note }), ...rows],
		}),
		() => {
			owner.setAttribute("aria-expanded", "false");
			if (document.activeElement === document.body) input?.focus({ preventScroll: true });
		},
	);
	owner.setAttribute("aria-expanded", "true");
}

/** Through the browser's own setter, so Torn's text box notices whether we run beside the page or inside it. */
function typeInto(input: HTMLTextAreaElement, text: string, cursor: number) {
	Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, text);
	input.dispatchEvent(new Event("input", { bubbles: true }));
	input.focus();
	input.setSelectionRange(cursor, cursor);
}

function suggestNames(input: HTMLTextAreaElement) {
	listening.add(input);
	let options: Person[] = [];
	let chosen = 0;
	let list: HTMLElement | null = null;

	const close = () => {
		if (list && panel?.element === list) panel.close();
		list = null;
	};

	const pick = (person: Person) => {
		const typed = typedMention(input.value.slice(0, input.selectionStart));
		close();
		if (!typed) return;

		const start = `${input.value.slice(0, typed.start)}@${person.name} `;
		typeInto(input, start + input.value.slice(input.selectionStart).replace(/^ /, ""), start.length);
	};

	const choose = (index: number) => {
		chosen = (index + options.length) % options.length;
		[...list!.children].forEach((row, i) => row.setAttribute("aria-selected", String(i === chosen)));
	};

	const update = () => {
		const typed = typedMention(input.value.slice(0, input.selectionStart));
		options = typed
			? suggest(
					people().filter(({ id }) => id !== roster?.you),
					typed.typed,
				)
			: [];
		// Nothing left to finish.
		if (!options.length || (options.length === 1 && options[0].name === typed?.typed)) return close();

		const rows = options.map((person) => {
			const row = personRow(person, "div", person.position ?? "");
			row.setAttribute("role", "option");
			row.addEventListener("pointerdown", (event) => event.preventDefault());
			row.addEventListener("click", () => pick(person));
			return row;
		});
		list = elementBuilder({ type: "div", class: styles.panel, attributes: { role: "listbox", "aria-label": "Faction members" }, children: rows });
		openPanel(input, list);
		choose(0);
	};

	input.addEventListener("input", update);
	input.addEventListener("click", update);
	input.addEventListener("blur", close);
	input.addEventListener(
		"keydown",
		(event) => {
			if (!list?.isConnected || event.isComposing) return;

			if (event.key === "ArrowDown") choose(chosen + 1);
			else if (event.key === "ArrowUp") choose(chosen - 1);
			else if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") pick(options[chosen]);
			else if (event.key === "Escape") close();
			else return;

			// Otherwise Torn would send the message, or the other name helper would finish it too.
			event.preventDefault();
			event.stopImmediatePropagation();
		},
		true,
	);
}

export default class RisingChatFeature extends Feature {
	constructor() {
		super("Better Faction Chat", "rising");
	}

	override precondition() {
		return !is2FACheckPage();
	}

	override isEnabled() {
		return needsRoster() || settings.pages.rising.chatTimes;
	}

	override async execute() {
		await requireChatsLoaded();

		SCRIPT_INJECTOR.injectChatTimes();
		new MutationObserver(refreshSoon).observe(findElement(SELECTOR_CHAT_ROOT), {
			childList: true,
			characterData: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-rising-time"],
		});
		setInterval(refreshSoon, ASK_EVERY);
		refresh();
	}

	override requiresScreenInformation() {
		return false;
	}
}
