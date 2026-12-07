import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { UserError } from "./errors.js";

/**
 * The app's own settings, from the "ogier" field of the package.json beside src-tauri.
 * @typedef {{ ios: { before?: string, push: boolean, debug: boolean } }} Options
 */

/**
 * @typedef {object} App
 * @property {string} root The directory holding src-tauri and the app's package.json.
 * @property {string} srcTauri
 * @property {string} workspace The nearest directory at or above root with pnpm-lock.yaml, where pnpm install runs.
 * @property {string} productName
 * @property {string} identifier
 * @property {string[]} processNames Names a running copy can have: the bundle's binary and a tauri dev build's.
 * @property {any} conf src-tauri/tauri.conf.json
 * @property {any} iosConf src-tauri/tauri.ios.conf.json, or undefined
 * @property {any} pkg The app's package.json.
 * @property {Options} options
 * @property {boolean} hasIos Whether the app builds for iPhone: it has iOS settings or an Xcode project.
 */

/**
 * Finds the Tauri app at or above a directory.
 * @param {string} start
 * @returns {App}
 */
export function findApp(start) {
	let root = resolve(start);
	while (!existsSync(join(root, "src-tauri", "tauri.conf.json"))) {
		const parent = dirname(root);
		if (parent === root) throw new UserError(`No src-tauri/tauri.conf.json in ${start} or above it.`);
		root = parent;
	}
	const srcTauri = join(root, "src-tauri");
	let workspace = root;
	while (!existsSync(join(workspace, "pnpm-lock.yaml")) && dirname(workspace) !== workspace) workspace = dirname(workspace);
	if (!existsSync(join(workspace, "pnpm-lock.yaml"))) workspace = root;

	const conf = readJson(join(srcTauri, "tauri.conf.json"));
	const iosConf = existsSync(join(srcTauri, "tauri.ios.conf.json")) ? readJson(join(srcTauri, "tauri.ios.conf.json")) : undefined;
	const pkg = existsSync(join(root, "package.json")) ? readJson(join(root, "package.json")) : {};
	if (typeof conf.productName !== "string") throw new UserError("src-tauri/tauri.conf.json has no productName.");
	if (typeof conf.identifier !== "string") throw new UserError("src-tauri/tauri.conf.json has no identifier.");

	const cargo = existsSync(join(srcTauri, "Cargo.toml")) ? readFileSync(join(srcTauri, "Cargo.toml"), "utf8") : "";
	const cargoName = /^\[package\][^[]*?^name\s*=\s*"([^"]+)"/m.exec(cargo)?.[1];
	const processNames = [...new Set([conf.mainBinaryName, conf.productName, cargoName].filter((name) => typeof name === "string"))];

	return {
		root,
		srcTauri,
		workspace,
		productName: conf.productName,
		identifier: conf.identifier,
		processNames,
		conf,
		iosConf,
		pkg,
		options: readOptions(pkg.ogier),
		hasIos: iosConf !== undefined || conf.bundle?.iOS !== undefined || existsSync(join(srcTauri, "gen", "apple")),
	};
}

/**
 * Checks the "ogier" field of package.json.
 * @param {unknown} raw
 * @returns {Options}
 */
export function readOptions(raw) {
	/** @type {Options} */
	const options = { ios: { push: false, debug: false } };
	if (raw === undefined) return options;
	const top = record(raw, "ogier");
	for (const key of Object.keys(top)) if (key !== "ios") throw new UserError(`package.json ogier.${key} isn't a setting; the only one is ogier.ios.`);
	if (top.ios === undefined) return options;
	const ios = record(top.ios, "ogier.ios");
	for (const [key, value] of Object.entries(ios)) {
		if (key === "before" && typeof value === "string") options.ios.before = value;
		else if ((key === "push" || key === "debug") && typeof value === "boolean") options.ios[key] = value;
		else if (key === "before") throw new UserError("package.json ogier.ios.before should be a shell command, as a string.");
		else if (key === "push" || key === "debug") throw new UserError(`package.json ogier.ios.${key} should be true or false.`);
		else throw new UserError(`package.json ogier.ios.${key} isn't a setting; they are before, push and debug.`);
	}
	return options;
}

/**
 * @param {unknown} value
 * @param {string} name
 * @returns {Record<string, unknown>}
 */
function record(value, name) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) throw new UserError(`package.json ${name} should be an object.`);
	return /** @type {Record<string, unknown>} */ (value);
}

/** @param {string} path */
function readJson(path) {
	try {
		return JSON.parse(readFileSync(path, "utf8"));
	} catch (error) {
		throw new UserError(`Couldn't read ${path}: ${error instanceof Error ? error.message : error}`);
	}
}
