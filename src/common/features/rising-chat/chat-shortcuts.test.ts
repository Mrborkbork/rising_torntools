import { describe, expect, test } from "bun:test";
import { readBankRequest, readShortcut } from "./chat-shortcuts";

describe("chat shortcuts", () => {
	test("tells them from ordinary messages", () => {
		expect(readShortcut("/bank 5m for xanax ")).toEqual({ name: "bank", typed: "bank", rest: "5m for xanax" });
		expect(readShortcut(" /HIT")).toEqual({ name: "hit", typed: "hit", rest: "" });
		expect(readShortcut("/bnk 5m")).toMatchObject({ name: null, typed: "bnk" });
		for (const text of ["hello", "use /bank 5m", "/", "/r/torn", "5/10", "//hit"]) expect(readShortcut(text)).toBeNull();
	});
	test("reads how much and what for", () => {
		expect(readBankRequest("5m")).toEqual({ amount: "5m", note: "" });
		expect(readBankRequest("$2.5 B for the war")).toEqual({ amount: "2.5b", note: "for the war" });
		expect(readBankRequest("25,000,000 xanax")).toEqual({ amount: "25,000,000", note: "xanax" });
	});
	test("never guesses an amount", () => {
		for (const text of ["", "5", "5 million", "5mil", "all", "xanax 5m", "-5m"]) expect(readBankRequest(text)).toBeNull();
	});
});
