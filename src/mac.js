import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { UserError } from "./errors.js";
import { capture, run } from "./run.js";

/**
 * Builds the .app and replaces the copy in /Applications. Quits a running copy first, including one started with
 * tauri dev, so the new one opens. The build is ad hoc signed (bundle.macOS.signingIdentity "-") and not notarized.
 * The app's settings survive: they live in its config directory, not the bundle.
 * @param {import("./app.js").App} app
 */
export async function installMac(app) {
	if (process.platform !== "darwin") throw new UserError(`${app.productName}.app builds only on a Mac.`);
	run("pnpm", ["install", "--frozen-lockfile"], { cwd: app.workspace });
	run("pnpm", ["tauri", "build", "--bundles", "app"], { cwd: app.root });

	const built = join(targetDir(app.srcTauri), "release", "bundle", "macos", `${app.productName}.app`);
	if (!existsSync(built)) throw new UserError(`The build made no ${built}`);

	run("osascript", ["-e", `quit app "${app.productName}"`], { allowFail: true, quiet: true });
	for (const name of app.processNames) run("pkill", ["-x", name], { allowFail: true, quiet: true });
	await sleep(1000);

	const installed = join("/Applications", `${app.productName}.app`);
	rmSync(installed, { recursive: true, force: true });
	run("ditto", [built, installed]);
	console.log(`Installed ${installed}`);
	run("open", [installed]);
}

/**
 * Cargo's target directory for the crate: src-tauri/target unless a Cargo workspace or CARGO_TARGET_DIR moves it.
 * @param {string} srcTauri
 */
export function targetDir(srcTauri) {
	const metadata = capture("cargo", ["metadata", "--format-version", "1", "--no-deps"], { cwd: srcTauri });
	if (metadata) {
		try {
			const dir = JSON.parse(metadata).target_directory;
			if (typeof dir === "string") return dir;
		} catch {}
	}
	return join(srcTauri, "target");
}
