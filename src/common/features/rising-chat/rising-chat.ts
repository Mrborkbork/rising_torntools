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
	SELECTOR_CHAT_V3__SEND_BUTTON,
} from "@common/utilities/dom/selectors/chat-selectors";
import { formatNumber } from "@common/utilities/formatting";
import { localdata, settings } from "@common/utilities/storage/database";
import { is2FACheckPage } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import { Feature } from "@features/feature";
import { tornClock } from "@features/rising-flight/flight-advice";
import { RISING_HOST } from "@features/rising-shared/site";
import type { ChatMember, ChatRoster } from "@features/rising-shared/site";
import { attackUrl, getBank, getChatRoster, getCrimeSlots, postBank, postRevive, profileUrl, takeTarget } from "@features/rising-shared/site-client";
import { catchUp, firstNew } from "./chat-catch-up";
import { ago, byPresence, duration, mentions, messageId, placeOf, presenceOf, suggest, tornTime, typedMention } from "./chat-members";
import type { Presence } from "./chat-members";
import { readBankRequest, readShortcut, SHORTCUTS } from "./chat-shortcuts";
import styles from "./rising-chat.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const FACTION_CHAT = "[id^='faction-'], #faction";
const ASK_EVERY = TO_MILLIS.MINUTES;
const REMEMBER_DISMISSED = 50;
/** Only messages this new are worth an alert: scrolling back finds old ones. */
const FRESH = TO_MILLIS.MINUTES * 2;

interface Mention {
	id: number;
	/** Where it was in the chat, for when Torn has taken it off the page again. */
	top: number;
}

interface Strip {
	element: HTMLElement;
	count: HTMLButtonElement;
	fresh: HTMLButtonElement;
	mentions: HTMLElement;
	mentionText: HTMLElement;
	found: Mention[];
	current: number;
	/** Whether the messages have been looked through once, so what comes after is new. */
	looked: boolean;
	status: HTMLElement;
	row: HTMLElement;
	notice: HTMLElement;
}

type Person = ChatMember & { presence: Presence };

let roster: ChatRoster | null = null;
let askedAt = 0;
let trouble: string | null = null;
let panel: { element: HTMLElement; owner: HTMLElement; close: () => void } | null = null;
let waiting = false;
const strips = new WeakMap<HTMLElement, Strip>();
const lastSpoke = new Map<number, number>();
const listening = new WeakSet<HTMLElement>();
let sending = false;

const wanted = () => settings.pages.rising;
const needsRoster = () =>
	wanted().chatStatus ||
	wanted().chatMembers ||
	wanted().chatMentions ||
	wanted().chatNotice ||
	wanted().chatReply ||
	wanted().chatShortcuts ||
	wanted().chatLeaders;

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

		const strip = needsRoster() || wanted().chatNew ? addStrip(chat) : null;
		if (strip) {
			drawNotice(strip);
			if (wanted().chatNew) markNew(chat, strip, messages);
			if (wanted().chatMentions) findMentions(chat, strip, messages);
			drawStrip(strip);
		}

		const input = findElement<HTMLTextAreaElement>("textarea", chat, true);
		if (input && strip && !listening.has(input)) {
			listening.add(input);
			if (wanted().chatMentions || wanted().chatShortcuts) suggestWhileTyping(input);
			if (wanted().chatShortcuts) runShortcuts(chat, input);
		}
		if (wanted().chatReply && !listening.has(chat)) {
			listening.add(chat);
			offerReply(chat);
		}
	}
}

async function askRoster() {
	if (!needsRoster() || (document.hidden && roster) || Date.now() - askedAt < ASK_EVERY) return;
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
	return findAllElements(SELECTOR_CHAT_V3__MESSAGE, chat).map(readMessage);
}

function readMessage(element: HTMLElement): Message {
	const sender = findElement<HTMLAnchorElement>(SELECTOR_CHAT_V3__MESSAGE_SENDER, element, true);
	const mine = !!element.closest(SELECTOR_CHAT_V3__MESSAGE_SELF);
	const linked = Number(sender?.getAttribute("href")?.match(/XID=(\d+)/)?.[1]) || null;
	const senderId = linked ?? (mine ? (roster?.you ?? null) : null);
	const body = findElement("[class*='message___']", element, true);
	const time = Number(element.dataset.risingTime) || null;

	if (senderId !== null && time !== null && time > (lastSpoke.get(senderId) ?? 0)) lastSpoke.set(senderId, time);
	if (body) {
		setMark(body, "risingClock", wanted().chatTimes && time !== null ? tornTime(time) : null);
	}
	return { element, sender, senderId, text: body?.textContent ?? "", time };
}

function markSender(sender: HTMLAnchorElement, person: Person | undefined) {
	const shown = wanted().chatStatus ? person : undefined;
	setMark(sender, "risingPresence", shown?.presence ?? null);
	setMark(sender, "risingPlace", shown ? placeOf(shown.state) : null);
	setMark(sender, "risingLeader", wanted().chatLeaders && person?.leader ? "" : null);
	const title = shown ? describe(shown) : "";
	if (sender.title !== title) sender.title = title;
}

// ---------- New since they left ----------

function markNew(chat: HTMLElement, strip: Strip, messages: Message[]) {
	const timed = messages.filter(({ time }) => time !== null).sort((a, b) => a.time! - b.time!);
	const state = localdata.risingChatRead;
	const next = document.hidden ? state : catchUp(state, timed.at(-1)?.time ?? 0, Date.now());
	if (next !== state) {
		// Straight away too, as the next refresh can come before the saving is done.
		localdata.risingChatRead = next;
		void ttStorage.change({ localdata: { risingChatRead: next } });
	}

	const scroller = findElement(SELECTOR_CHAT_V3__BOX_SCROLLER, chat);
	const first = firstNew(
		timed.map(({ time }) => time),
		next.mark,
		scroller.scrollTop < 5,
	);
	for (const { element } of messages) setMark(element, "risingNew", timed[first]?.element === element ? "" : null);
	strip.fresh.hidden = !next.mark || first !== -1;
}

/** Torn only has the messages around the ones in view on the page, so this climbs until the line turns up. */
function jumpToNew(chat: HTMLElement) {
	const scroller = findElement(SELECTOR_CHAT_V3__BOX_SCROLLER, chat);
	let steps = 60;
	const climb = () => {
		refresh();
		const line = findElement("[data-rising-new]", chat, true);
		if (line) return line.scrollIntoView({ block: "center" });
		if (scroller.scrollTop < 5 || !chat.isConnected || !steps--) return;
		scroller.scrollTop -= scroller.clientHeight * 0.8;
		setTimeout(climb, 120);
	};
	climb();
}

// ---------- Mentions ----------

function findMentions(chat: HTMLElement, strip: Strip, messages: Message[]) {
	const me = roster?.members.find(({ id }) => id === roster!.you);
	const scroller = findElement(SELECTOR_CHAT_V3__BOX_SCROLLER, chat);
	const listTop = scroller.getBoundingClientRect().top - scroller.scrollTop;

	for (const { element, sender, senderId, text, time } of messages) {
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
			if (strip.looked && (time === null || Date.now() - time < FRESH)) tellPlayer(id, `${nameOf(sender, senderId)}: ${text}`);
		}
	}
	if (me) strip.looked = true;
}

const nameOf = (sender: HTMLElement | null, senderId: number | null) =>
	roster?.members.find(({ id }) => id === senderId)?.name ?? sender?.textContent.replace(/:\s*$/, "") ?? "Someone";

function tellPlayer(id: number, text: string) {
	const seen = !document.hidden && document.hasFocus();
	if (seen || wanted().chatAlerts) RISING_HOST.mention({ id, text, seen });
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

	// The part of the chat with the text box, wherever other tools have put themselves around it.
	const footer = findElement("textarea", chat, true)?.closest("[class*='content___'] > *");
	if (!footer) return null;

	const button = (text: string, label: string, click: () => void): HTMLButtonElement =>
		elementBuilder({ type: "button", text, attributes: { type: "button", "aria-label": label, title: label }, events: { click } });

	const count: HTMLButtonElement = elementBuilder({
		type: "button",
		attributes: { type: "button", "aria-expanded": "false" },
		events: { click: () => showMembers(count, findElement<HTMLTextAreaElement>("textarea", chat, true)) },
	});
	const fresh = button("New ↑", "Go to the first message since you left", () => jumpToNew(chat));
	fresh.hidden = true;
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
	const status = elementBuilder({ type: "p", class: styles.status, attributes: { role: "status" } });
	const row = elementBuilder({ type: "div", class: styles.strip, children: [count, fresh, mentionBar] });
	const element = elementBuilder({ type: "div", class: "tt-rising-chat", children: [status, row] });
	const notice = elementBuilder({ type: "div", class: ["tt-rising-notice", styles.notice] });
	status.hidden = notice.hidden = true;
	const strip: Strip = {
		element,
		count,
		fresh,
		mentions: mentionBar,
		mentionText,
		found: existing?.found ?? [],
		current: existing?.current ?? 0,
		looked: existing?.looked ?? false,
		status,
		row,
		notice,
	};
	strips.set(chat, strip);
	drawStrip(strip);
	footer.before(notice, element);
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
	strip.row.hidden = strip.count.hidden && strip.mentions.hidden && strip.fresh.hidden;
}

function drawNotice(strip: Strip) {
	const notice = wanted().chatNotice ? roster?.notice : null;
	const shown = notice && notice.id !== localdata.risingNoticeHidden ? notice : null;
	const key = shown ? String(shown.id) : "";
	if ((strip.notice.dataset.notice ?? "") === key) return;

	strip.notice.dataset.notice = key;
	strip.notice.hidden = !shown;
	if (!shown) return strip.notice.replaceChildren();

	strip.notice.replaceChildren(
		elementBuilder({ type: "span", text: shown.text, attributes: { title: shown.by ? `Pinned by ${shown.by}` : "Pinned by leadership" } }),
		elementBuilder({
			type: "button",
			text: "×",
			attributes: { type: "button", "aria-label": "Hide this notice", title: "Hide this notice" },
			events: { click: () => void ttStorage.change({ localdata: { risingNoticeHidden: shown.id } }).then(() => drawNotice(strip)) },
		}),
	);
}

let hushing: ReturnType<typeof setTimeout> | undefined;

/** A line above the text box that goes away by itself. */
function say(strip: Strip, text: string, undo?: () => void) {
	clearTimeout(hushing);
	strip.status.hidden = !text;
	strip.status.replaceChildren(
		text,
		...(undo
			? [" ", elementBuilder({ type: "button", class: sharedStyles.link, text: "Cancel it", attributes: { type: "button" }, events: { click: undo } })]
			: []),
	);
	if (text) hushing = setTimeout(() => say(strip, ""), TO_MILLIS.SECONDS * (undo ? 20 : 10));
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
	setMark(row, "risingLeader", wanted().chatLeaders && person.leader ? "" : null);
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

interface Suggestion {
	row: HTMLElement;
	/** What replaces the unfinished word, which starts here. */
	text: string;
	start: number;
}

function suggestions(before: string): Suggestion[] {
	const command = wanted().chatShortcuts ? before.match(/^\/([a-z]*)$/i) : null;
	if (command)
		return SHORTCUTS.filter(({ name }) => name.startsWith(command[1].toLowerCase()) && name !== command[1].toLowerCase()).map(
			({ name, example, about }) => ({
				row: elementBuilder({
					type: "div",
					class: styles.person,
					children: [elementBuilder({ type: "span", text: example }), elementBuilder({ type: "span", text: about })],
				}),
				text: name === "bank" ? "/bank " : `/${name}`,
				start: 0,
			}),
		);

	const typed = wanted().chatMentions ? typedMention(before) : null;
	if (!typed) return [];
	const found = suggest(
		people().filter(({ id }) => id !== roster?.you),
		typed.typed,
	);
	// Nothing left to finish.
	if (found.length === 1 && found[0].name === typed.typed) return [];
	return found.map((person) => ({ row: personRow(person, "div", person.position ?? ""), text: `@${person.name} `, start: typed.start }));
}

function suggestWhileTyping(input: HTMLTextAreaElement) {
	let options: Suggestion[] = [];
	let chosen = 0;
	let list: HTMLElement | null = null;

	const close = () => {
		if (list && panel?.element === list) panel.close();
		list = null;
	};

	const pick = ({ text, start }: Suggestion) => {
		const after = input.value.slice(input.selectionStart);
		close();
		typeInto(input, input.value.slice(0, start) + text + (text.endsWith(" ") ? after.replace(/^ /, "") : after), start + text.length);
	};

	const choose = (index: number) => {
		chosen = (index + options.length) % options.length;
		options.forEach(({ row }, i) => row.setAttribute("aria-selected", String(i === chosen)));
	};

	const update = () => {
		options = suggestions(input.value.slice(0, input.selectionStart));
		if (!options.length) return close();

		for (const option of options) {
			option.row.setAttribute("role", "option");
			option.row.addEventListener("pointerdown", (event) => event.preventDefault());
			option.row.addEventListener("click", () => pick(option));
		}
		list = elementBuilder({
			type: "div",
			class: styles.panel,
			attributes: { role: "listbox", "aria-label": "Suggestions" },
			children: options.map(({ row }) => row),
		});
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

// ---------- Shortcuts ----------

/** Catches a shortcut before Torn sees it, whether it is sent with Enter or with the button. */
function runShortcuts(chat: HTMLElement, input: HTMLTextAreaElement) {
	let warnedAbout: string | null = null;

	const caught = (event: Event) => {
		const shortcut = readShortcut(input.value);
		const strip = strips.get(chat);
		if (!shortcut || !strip) return;
		// Not one of ours, but sent a second time: they do mean to post it.
		if (!shortcut.name && warnedAbout === input.value) return;

		event.preventDefault();
		event.stopImmediatePropagation();
		warnedAbout = input.value;
		if (!shortcut.name)
			say(strip, `There's no /${shortcut.typed}. Try ${SHORTCUTS.map(({ name }) => `/${name}`).join(", ")}, or send it again to post it.`);
		else if (!sending) void run(strip, input, shortcut.name, shortcut.rest);
	};

	input.addEventListener("keydown", (event) => event.key === "Enter" && !event.shiftKey && !event.isComposing && caught(event), true);
	chat.addEventListener("click", (event) => (event.target as Element).closest(SELECTOR_CHAT_V3__SEND_BUTTON) && caught(event), true);
}

async function run(strip: Strip, input: HTMLTextAreaElement, name: (typeof SHORTCUTS)[number]["name"], rest: string) {
	const typed = input.value;
	sending = true;
	const actions = { bank: askBank, revive: askRevive, hit: openTarget, balance: tellBalance, oc: tellCrime, who: tellWho };
	const done = await actions[name](strip, rest).finally(() => (sending = false));
	// They may have started on something else meanwhile.
	if (done && input.value === typed) typeInto(input, "", 0);
}

async function askBank(strip: Strip, rest: string): Promise<boolean> {
	const request = readBankRequest(rest);
	if (!request) {
		say(strip, "Say how much, like /bank 5m or /bank 5m for xanax.");
		return false;
	}

	say(strip, "Asking the bank…");
	const answer = await postBank(request);
	if (!answer.ok) {
		say(strip, answer.error);
		return false;
	}

	const { pending, message } = answer.data;
	const newest = pending.length ? pending.reduce((a, b) => (b.id > a.id ? b : a)) : null;
	say(
		strip,
		`${newest ? `${newest.text}: ` : ""}${message ?? "Request sent."}`,
		newest
			? () => {
					say(strip, "Cancelling…");
					void postBank({ cancel: newest.id }).then((undone) => say(strip, undone.ok ? (undone.data.message ?? "Request cancelled.") : undone.error));
				}
			: undefined,
	);
	return true;
}

async function askRevive(strip: Strip): Promise<boolean> {
	if (document.body.dataset.layout !== "hospital" && placeOf(roster?.members.find(({ id }) => id === roster!.you)?.state ?? "") !== "hospital") {
		say(strip, "You're not in hospital.");
		return false;
	}

	say(strip, "Asking…");
	const answer = await postRevive({ action: "ask" });
	say(strip, answer.ok ? (answer.data.message ?? "Asked.") : answer.error);
	return answer.ok;
}

async function openTarget(strip: Strip): Promise<boolean> {
	say(strip, "Finding a target…");
	const answer = await takeTarget();
	if (answer.ok && answer.data.target) {
		say(strip, `Opening ${answer.data.target.name}…`);
		location.href = attackUrl(answer.data.target.id);
		return true;
	}

	say(strip, answer.ok ? "No free targets. They're all in hospital, taken or too strong right now." : answer.error);
	return answer.ok;
}

async function tellBalance(strip: Strip): Promise<boolean> {
	say(strip, "Checking…");
	const answer = await getBank();
	if (!answer.ok) say(strip, answer.error);
	else {
		const { balance, pending } = answer.data;
		const asked = pending.length ? ` Waiting: ${pending.map(({ text }) => text).join(", ")}.` : "";
		say(
			strip,
			(balance === null ? "The faction site doesn't know your balance yet." : `You have ${formatNumber(balance, { currency: true })} in the vault.`) +
				asked,
		);
	}
	return answer.ok;
}

async function tellCrime(strip: Strip): Promise<boolean> {
	say(strip, "Checking…");
	const answer = await getCrimeSlots();
	if (!answer.ok) {
		say(strip, answer.error);
		return false;
	}

	const { mine, openSlots } = answer.data;
	if (!mine) say(strip, `You're not in a crime. ${openSlots === 1 ? "1 slot is" : `${openSlots || "No"} slots are`} open.`);
	else {
		const now = Date.now();
		const ready = mine.readyAt ? Date.parse(mine.readyAt) : null;
		const when =
			ready === null
				? "No time yet."
				: ready <= now
					? "It's ready now."
					: `${mine.open ? `${mine.open} ${mine.open === 1 ? "slot is" : "slots are"} still open, so ${tornClock(ready, now)} at the earliest` : `Ready at ${tornClock(ready, now)}`}, in ${duration(ready - now)}.`;
		say(strip, `${mine.position} in ${mine.crime} (level ${mine.level}). ${when}`);
	}
	return true;
}

async function tellWho(strip: Strip): Promise<boolean> {
	if (!roster) {
		say(strip, trouble ?? "The member list is still loading. Try again in a moment.");
		return false;
	}

	const here = people()
		.filter(({ id, presence, state }) => id !== roster!.you && presence === "online" && placeOf(state) === null)
		.sort(byPresence)
		.map(({ name }) => name);
	const checked = roster.checkedAt ? ` Checked ${ago(Date.parse(roster.checkedAt), Date.now())}.` : "";
	say(
		strip,
		here.length
			? `${here.length} online and free: ${here.slice(0, 25).join(", ")}${here.length > 25 ? ` and ${here.length - 25} more` : ""}.${checked}`
			: `Nobody else is online and free right now.${checked}`,
	);
	return true;
}

// ---------- Reply button ----------

/** One button that moves to the message under the pointer, so nothing is added inside Torn's messages. On a phone, tap the message. */
function offerReply(chat: HTMLElement) {
	let name = "";
	let shownOn: HTMLElement | null = null;
	const button: HTMLButtonElement = elementBuilder({
		type: "button",
		class: styles.reply,
		text: "Reply",
		attributes: { type: "button" },
		events: {
			click: () => {
				hide();
				const input = findElement<HTMLTextAreaElement>("textarea", chat, true);
				if (!input) return;

				const text = mentions(input.value, name) ? input.value : `@${name} ${input.value}`;
				typeInto(input, text, text.length);
			},
		},
	});
	const hide = () => button.remove();

	const follow = (event: Event) => {
		const target = event.target as Element;
		const element = target.closest<HTMLElement>(SELECTOR_CHAT_V3__MESSAGE);
		if (!element) return hide();
		if (element === shownOn && button.isConnected) return;
		shownOn = element;

		const { sender, senderId } = readMessage(element);
		if (!sender || senderId === roster?.you || element.closest(SELECTOR_CHAT_V3__MESSAGE_SELF)) return hide();

		name = nameOf(sender, senderId);
		button.setAttribute("aria-label", `Reply to ${name}`);
		const box = element.getBoundingClientRect();
		const list = target.closest(SELECTOR_CHAT_V3__BOX_SCROLLER)?.getBoundingClientRect();
		document.body.append(button);
		button.style.top = `${Math.max(box.top - 9, list?.top ?? 0)}px`;
		button.style.left = `${box.right - button.offsetWidth}px`;
	};
	chat.addEventListener("pointerover", follow);
	// Scrolling hides it. The first move after that brings it back, even on the same message.
	chat.addEventListener("pointermove", follow);
	chat.addEventListener("pointerleave", (event) => event.pointerType !== "touch" && event.relatedTarget !== button && hide());
	chat.addEventListener("scroll", hide, true);
	button.addEventListener("pointerleave", (event) => event.pointerType !== "touch" && !chat.contains(event.relatedTarget as Node | null) && hide());
	// Closing the chat takes the button with it.
	new MutationObserver(() => !chat.isConnected && hide()).observe(findElement(SELECTOR_CHAT_ROOT), { childList: true, subtree: true });
}

export default class RisingChatFeature extends Feature {
	constructor() {
		super("Better Faction Chat", "rising");
	}

	override precondition() {
		return !is2FACheckPage();
	}

	override isEnabled() {
		return needsRoster() || settings.pages.rising.chatTimes || settings.pages.rising.chatNew || settings.pages.rising.chatShortcuts;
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
