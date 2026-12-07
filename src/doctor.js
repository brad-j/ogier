import { existsSync } from "node:fs";
import { join } from "node:path";
import { capture, which } from "./run.js";
import { findTeam } from "./team.js";

export const NODE_FLOOR = [22, 18];

/**
 * Reports which tools the app needs are present, and returns 1 if any is missing. Installs nothing.
 * @param {import("./app.js").App} app
 */
export function doctor(app) {
	let missing = 0;
	/** @param {string} label @param {string} value */
	const say = (label, value) => console.log(`${label.padEnd(20)} ${value}`);
	/** @param {string} label @param {string} fix */
	const miss = (label, fix) => {
		say(label, `MISSING: ${fix}`);
		missing++;
	};

	say("app", `${app.productName} (${app.identifier}) in ${app.root}`);

	const node = process.versions.node;
	const engines = typeof app.pkg.engines?.node === "string" ? app.pkg.engines.node : undefined;
	const floor = engines ? minimum(engines) : undefined;
	if (!atLeast(node, NODE_FLOOR)) miss("node", `${node} is older than ${NODE_FLOOR.join(".")}`);
	else if (floor && !atLeast(node, floor)) miss("node", `${node} is older than the app's engines.node (${engines})`);
	else say("node", node);

	const pnpm = capture("pnpm", ["-v"], { cwd: app.root });
	if (pnpm) say("pnpm", pnpm);
	else miss("pnpm", "corepack enable, or install pnpm");

	const rustc = capture("rustc", ["-V"]);
	if (rustc) say("rustc", rustc.split(" ")[1] ?? rustc);
	else miss("rustc", "rustup (https://rustup.rs)");
	if (!which("cargo")) miss("cargo", "comes with rustup");

	if (typeof app.pkg.scripts?.tauri !== "string") miss("tauri script", 'add "tauri": "tauri" to the scripts in package.json');
	else {
		const tauri = capture("pnpm", ["tauri", "-V"], { cwd: app.root });
		if (tauri) say("tauri cli", tauri.replace(/^tauri-cli /, ""));
		else miss("tauri cli", "pnpm install (@tauri-apps/cli is a dev dependency)");
	}

	if (process.platform === "darwin") {
		const developer = capture("xcode-select", ["-p"]);
		if (developer) say("xcode", developer);
		else miss("xcode", "xcode-select --install");
		if (app.hasIos) {
			if (developer && existsSync(join(developer, "Platforms", "iPhoneOS.platform"))) say("ios sdk", "present");
			else miss("ios sdk", "full Xcode from the App Store, opened once, then sudo xcode-select -s /Applications/Xcode.app");
			const targets = capture("rustup", ["target", "list", "--installed"])?.split("\n") ?? [];
			if (targets.includes("aarch64-apple-ios")) say("rust ios target", "aarch64-apple-ios");
			else miss("rust ios target", "rustup target add aarch64-apple-ios aarch64-apple-ios-sim (ogier install ios does it)");
			const team = findTeam(app, process.env);
			if ("team" in team) say("apple team", `${team.team} (${team.source})`);
			else miss("apple team", team.problem);
		}
	} else if (process.platform === "linux") {
		const webkit = capture("pkg-config", ["--modversion", "webkit2gtk-4.1"]);
		if (webkit) say("webkit2gtk", webkit);
		else miss("webkit2gtk", "libwebkit2gtk-4.1-dev, for Linux builds");
		if (app.hasIos) say("ios", "builds only on a Mac");
	}

	return missing === 0 ? 0 : 1;
}

/**
 * The lowest version a ">=x.y.z" range allows, or undefined for other ranges.
 * @param {string} range
 */
export function minimum(range) {
	const match = /^>=\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(range.trim());
	return match ? match.slice(1).map((part) => Number(part ?? 0)) : undefined;
}

/**
 * @param {string} version
 * @param {number[]} floor
 */
export function atLeast(version, floor) {
	const parts = version.split(".").map(Number);
	for (let i = 0; i < floor.length; i++) {
		const have = parts[i] ?? 0;
		const need = floor[i] ?? 0;
		if (have !== need) return have > need;
	}
	return true;
}
