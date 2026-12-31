import { expect, test } from "bun:test";
import { timeOf } from "./chat-times";

test("reads the message Torn is showing, not the one that was in that spot before", () => {
	const shown = {};
	const oldMessage: any = { memoizedProps: { message: { time: 1_798_000_000 } } };
	const newMessage: any = { memoizedProps: { message: { time: 1_798_000_600 } }, alternate: oldMessage };
	oldMessage.alternate = newMessage;
	const oldBox: any = { memoizedProps: {}, return: oldMessage };
	const newBox: any = { memoizedProps: shown, return: oldMessage, alternate: oldBox };
	oldBox.alternate = newBox;
	oldMessage.child = oldBox;
	newMessage.child = newBox;

	expect(timeOf({ __reactFiber$x: oldBox, __reactProps$x: shown })).toBe(1_798_000_600_000);
	expect(timeOf({})).toBeNull();
});

test("finds the time under another field name", () => {
	const props = { message: { createdAt: 1_798_000_900_000 } };
	expect(timeOf({ __reactFiber$x: { memoizedProps: props }, __reactProps$x: props })).toBe(1_798_000_900_000);
});
