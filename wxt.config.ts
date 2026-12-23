import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import type { Browser } from "@wxt-dev/browser";
import { defineConfig } from "wxt";
import type { UserManifest } from "wxt";
import { RISING_RELEASE } from "./src/extension/membership/release";

const APPEND_COMMIT_HASH_ENV = "APPEND_COMMIT_HASH";
const ENVIRONMENT_ENV = "TT_ENV";
const WXT_ZIP_COMMAND = "zip";

function shouldAppendCommitHash() {
	const envValue = process.env[APPEND_COMMIT_HASH_ENV];
	if (envValue !== undefined) return envValue.toLowerCase() !== "false";

	return !process.argv.includes(WXT_ZIP_COMMAND);
}

function appendCommitHashToVersion(manifest: Browser.runtime.Manifest) {
	if (!shouldAppendCommitHash()) return;

	const commitHash = spawnSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).stdout.trim();
	if (!commitHash) return;

	manifest.version_name += `, ${commitHash}`;
}

// See https://wxt.dev/api/config.html
// noinspection JSUnusedGlobalSymbols
export default defineConfig({
	srcDir: "src/extension",
	modules: ["@wxt-dev/auto-icons", "@wxt-dev/module-svelte"],
	autoIcons: {
		baseIconPath: "assets/icon.png",
	},
	alias: {
		"@common": resolve("./src/common"),
		"@features": resolve("./src/common/features"),
		"@extension": resolve("./src/extension"),
		"@public": resolve("./src/extension/public"),
		"@svelte": resolve("./src/extension/svelte"),
		"@userscripts": resolve("./src/userscripts"),
	},
	dev: {
		server: {
			// Enable source maps in development
		},
	},
	vite: (env) => ({
		define: {
			// Zip artifacts are release builds; plain production builds default to beta. TT_ENV overrides.
			__TT_ENV__: JSON.stringify(
				process.env[ENVIRONMENT_ENV] ?? (env.mode === "development" ? "development" : process.argv.includes(WXT_ZIP_COMMAND) ? "production" : "beta"),
			),
		},
		plugins: [tailwindcss()],
		build: {
			sourcemap: true,
			minify: false,
			target: ["chrome109", "firefox128", "edge109"],
			rolldownOptions: {
				checks: {
					bundlerTimings: false,
				},
			},
		},
		server: {
			hmr: {
				overlay: true,
			},
		},
		resolve: {
			alias: {
				lie: "false",
				url: "data:text/javascript,export const URL = globalThis.URL;",
			},
		},
		css: {
			modules: {
				localsConvention: "camelCaseOnly",
			},
		},
	}),
	hooks: {
		"build:manifestGenerated": (wxt, manifest) => {
			// Shipped as is from `public/`, so it stays the same file as the one maintained for the faction site.
			manifest.content_scripts ??= [];
			manifest.content_scripts.push({
				matches: ["https://www.torn.com/christmas_town.php*"],
				js: ["rising/ct-helper.js"],
				run_at: "document_start",
				world: "MAIN",
			});

			if (wxt.config.mode === "development") {
				manifest.name += " (DEV)";
			}

			manifest.version_name = `Rising ${RISING_RELEASE} (TornTools ${manifest.version})`;
			// The Chrome Web Store only takes an upload with a higher version than the last one.
			manifest.version += `.${RISING_RELEASE}`;
			appendCommitHashToVersion(manifest);
		},
	},
	manifest: ({ browser }): UserManifest => {
		// noinspection JSDeprecatedSymbols
		const manifest: UserManifest = {
			name: "The Rising for Torn",
			short_name: "The Rising",
			description: "Faction tools for members of The Rising in the browser game Torn. A modified version of TornTools.",
			/* oxlint-disable typescript/no-deprecated -- Firefox still supports the `author` key; only Chrome/Chrome Web Store ignore it */
			// @ts-expect-error Discouraged notation, but supported.
			author: "The Rising, based on TornTools by Mephiles [2087524] and contributors",
			host_permissions: ["https://torn.com/", "https://web-production-91e0d.up.railway.app/"],
			optional_host_permissions: [
				"https://www.tornstats.com/",
				"https://yata.yt/",
				"https://nuke.family/",
				"https://tornuhc.eu/",
				"https://api.no1irishstig.co.uk/",
				"https://prombot.co.uk:8443/",
				"https://api.lzpt.io/",
				"https://what-the-f.de/",
				"https://weav3r.dev/*",
				"https://ffscouter.com/",
				"https://moonvault.tail3a72e2.ts.net/revive",
				"https://torn-intel.com/",
				"https://*.torntools.tornplayground.eu/*",
				"https://tornprobability.com/",
			],
			permissions: ["storage", "notifications", "alarms", ...(browser === "chrome" ? ["background", "offscreen"] : [])],
			web_accessible_resources: [
				{
					resources: ["images/*", "*--inject.js", "*/*.js.map", "options.html"],
					matches: ["https://*.torn.com/*"],
				},
			],
			content_security_policy: {
				extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
			},
		};

		if (browser === "firefox") {
			manifest.browser_specific_settings = {
				gecko: {
					id: "the-rising-toolkit@therising.torn",
					strict_min_version: "128.0",
					data_collection_permissions: {
						required: ["none"],
						optional: ["technicalAndInteraction"],
					},
				},
				gecko_android: {},
			};
		}

		return manifest;
	},
	zip: {
		excludeSources: ["src/userscripts/", "tools/"],
	},
});
