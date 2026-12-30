import type { UserscriptMetadata } from "@userscripts/entries/userscript-metadata";

const SITE = "https://web-production-91e0d.up.railway.app";

const metadata: UserscriptMetadata = {
	name: "The Rising",
	description: "The Rising's faction tools for Torn PDA. Members only. A modified part of TornTools, not made or supported by its team.",
	// The first number is the release: keep it equal to RISING_PHONE_RELEASE. Torn PDA only reads versions of exactly three numbers.
	version: "21.0.0",
	// Torn PDA doesn't know wildcards in the middle: "*.torn.com" would never match there.
	matches: ["https://www.torn.com/*"],
	runAt: "document-end",
	connect: ["web-production-91e0d.up.railway.app"],
	standalone: {
		name: "The Rising for Torn PDA",
		namespace: "the-rising.torn-pda",
		author: "The Rising, based on TornTools by Mephiles [2087524], DeKleineKobini [2114440] and contributors",
		icon: `${SITE}/icon.png`,
		supportURL: "https://github.com/Mrborkbork/rising_torntools/tree/rising",
		downloadURL: `${SITE}/downloads/the-rising-torn-pda.user.js`,
	},
};

export default metadata;
