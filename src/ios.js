import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pickPhone } from "./devices.js";
import { UserError } from "./errors.js";
import { capture, run, which } from "./run.js";
import { findTeam } from "./team.js";
import { patchPbxproj, patchProjectYml } from "./xcode.js";

/**
 * Makes or refreshes the Xcode project, without building.
 * @param {import("./app.js").App} app
 */
export function setupIos(app) {
	const env = checkMac(app);
	prepare(app, env);
	console.log("The Xcode project is ready; ogier install ios builds the app and installs it on the iPhone.");
}

/**
 * Builds the iPhone app and installs it on a connected phone, replacing the one there, then opens it. Picks the phone
 * before building, so a missing one fails in seconds. The build archives only: the IPA export fails on a missing temp
 * file, and devicectl installs the archive's app. Run it at the Mac, not over ssh, where the keychain is locked and
 * signing fails (errSecInternalComponent).
 * @param {import("./app.js").App} app
 * @param {string | undefined} wanted
 */
export function installIos(app, wanted) {
	const env = checkMac(app);
	const phone = findPhone(wanted);
	console.log(`Installing on ${phone.name} (${phone.udid ?? phone.id})`);
	prepare(app, env);

	const build = join(app.srcTauri, "gen", "apple", "build");
	for (const archive of archives(build)) rmSync(join(build, archive), { recursive: true, force: true });
	run("pnpm", ["tauri", "ios", "build", "--archive-only", ...(app.options.ios.debug ? ["--debug"] : [])], { cwd: app.root, env });
	const [archive] = archives(build);
	const products = archive && join(build, archive, "Products", "Applications");
	const bundle = products && existsSync(products) ? readdirSync(products).find((name) => name.endsWith(".app")) : undefined;
	if (!products || !bundle) throw new UserError(`The build made no app in ${build}/*.xcarchive/Products/Applications`);
	const built = join(products, bundle);

	run("xcrun", ["devicectl", "device", "install", "app", "--device", phone.id, built]);
	const identifier = capture("/usr/libexec/PlistBuddy", ["-c", "Print :CFBundleIdentifier", join(built, "Info.plist")]) ?? app.identifier;
	const opened = run("xcrun", ["devicectl", "device", "process", "launch", "--terminate-existing", "--device", phone.id, identifier], {
		allowFail: true,
		quiet: true,
	});
	console.log(
		opened
			? `Installed and opened ${app.productName} on ${phone.name}.`
			: `Installed ${app.productName}; it didn't open (a locked phone won't), so open it there. A first install may need Settings > General > VPN & Device Management to trust the developer.`,
	);
}

/**
 * Checks for a Mac with Xcode and a team id, and returns the environment the build runs with.
 * @param {import("./app.js").App} app
 */
function checkMac(app) {
	if (process.platform !== "darwin") throw new UserError("The iPhone app builds only on a Mac.");
	const developer = capture("xcode-select", ["-p"]);
	if (!developer || !existsSync(join(developer, "Platforms", "iPhoneOS.platform"))) {
		throw new UserError(
			"Needs Xcode, not only the command line tools: install it from the App Store, open it once, then run\n  sudo xcode-select -s /Applications/Xcode.app",
		);
	}
	const team = findTeam(app, process.env);
	if (!("team" in team)) throw new UserError(team.problem);
	return { ...process.env, APPLE_DEVELOPMENT_TEAM: team.team };
}

/** @param {string | undefined} wanted */
function findPhone(wanted) {
	const dir = mkdtempSync(join(tmpdir(), "ogier-"));
	try {
		const file = join(dir, "devices.json");
		run("xcrun", ["devicectl", "list", "devices", "--json-output", file], { quiet: true });
		return pickPhone(JSON.parse(readFileSync(file, "utf8")), wanted || process.env.OGIER_IOS_DEVICE || undefined);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

/**
 * Everything before the build: Rust targets, packages, the app's own step, the Xcode project and the fixes to it.
 * @param {import("./app.js").App} app
 * @param {NodeJS.ProcessEnv} env
 */
function prepare(app, env) {
	run("rustup", ["target", "add", "aarch64-apple-ios", "aarch64-apple-ios-sim"], { quiet: true });
	run("pnpm", ["install", "--frozen-lockfile"], { cwd: app.workspace });
	if (app.options.ios.before) run("sh", ["-c", app.options.ios.before], { cwd: app.root, env });

	const apple = join(app.srcTauri, "gen", "apple");
	if (!existsSync(apple)) run("pnpm", ["tauri", "ios", "init"], { cwd: app.root, env });

	// The app's iOS icons, when it has its own: tauri ios init fills the icon set from icon.png alone.
	const icons = join(app.srcTauri, "icons", "ios");
	const iconSet = join(apple, "Assets.xcassets", "AppIcon.appiconset");
	if (existsSync(icons) && existsSync(iconSet)) {
		for (const name of readdirSync(icons).filter((n) => n.endsWith(".png"))) copyFileSync(join(icons, name), join(iconSet, name));
	}

	// Tauri has no setting for the push entitlement on iOS. Kept to development: the build is signed for development,
	// and an App Store archive is re-signed as production. Xcode's automatic signing then turns on Push Notifications.
	if (app.options.ios.push) {
		const entitlements = readdirSync(apple)
			.filter((dir) => dir.endsWith("_iOS"))
			.map((dir) => join(apple, dir, `${dir}.entitlements`))
			.filter((file) => existsSync(file));
		if (entitlements.length === 0) throw new UserError(`No entitlements file in ${apple}; delete it and run again to remake it.`);
		for (const file of entitlements) {
			const plist = "/usr/libexec/PlistBuddy";
			if (capture(plist, ["-c", "Print :aps-environment", file]) === undefined) run(plist, ["-c", "Add :aps-environment string development", file]);
		}
	}

	const toolsPath = [...new Set(["pnpm", "node", "cargo"].map((tool) => which(tool)).filter((p) => p !== undefined).map((p) => dirname(p)))].join(":");
	const project = readdirSync(apple).find((name) => name.endsWith(".xcodeproj"));
	if (!project) throw new UserError(`No Xcode project in ${apple}; delete it and run again to remake it.`);
	rewrite(join(apple, project, "project.pbxproj"), (text) => patchPbxproj(text, toolsPath));
	rewrite(join(apple, "project.yml"), (text) => patchProjectYml(text, toolsPath));
}

/** @param {string} dir */
function archives(dir) {
	return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(".xcarchive")) : [];
}

/**
 * @param {string} file
 * @param {(text: string) => string} change
 */
function rewrite(file, change) {
	if (!existsSync(file)) return;
	const text = readFileSync(file, "utf8");
	const changed = change(text);
	if (changed !== text) writeFileSync(file, changed);
}
