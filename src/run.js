import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { delimiter, join } from "node:path";
import { UserError } from "./errors.js";

/** @typedef {{ cwd?: string, env?: NodeJS.ProcessEnv, allowFail?: boolean, quiet?: boolean }} RunOptions */

/**
 * Runs a command with its output on this terminal, printing it first. Throws unless it exits 0; with allowFail it
 * returns false instead.
 * @param {string} command
 * @param {string[]} args
 * @param {RunOptions} [options]
 */
export function run(command, args, options = {}) {
	if (!options.quiet) console.log(`$ ${[command, ...args].map(quote).join(" ")}`);
	const result = spawnSync(command, args, {
		cwd: options.cwd,
		env: options.env ?? process.env,
		stdio: options.quiet ? "ignore" : "inherit",
	});
	if (result.status === 0) return true;
	if (options.allowFail) return false;
	if (result.error) throw new UserError(`Couldn't run ${command}: ${result.error.message}`);
	throw new UserError(`${[command, ...args].map(quote).join(" ")} failed (${result.signal ?? `exit ${result.status}`}).`);
}

/**
 * Runs a command quietly and returns its trimmed stdout, or undefined when it fails or isn't installed.
 * @param {string} command
 * @param {string[]} args
 * @param {RunOptions} [options]
 */
export function capture(command, args, options = {}) {
	const result = spawnSync(command, args, {
		cwd: options.cwd,
		env: options.env ?? process.env,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
		maxBuffer: 16 * 1024 * 1024,
	});
	return result.status === 0 ? result.stdout.trim() : undefined;
}

/**
 * The tool's path on PATH, like command -v.
 * @param {string} tool
 */
export function which(tool) {
	for (const dir of (process.env.PATH ?? "").split(delimiter)) {
		const path = join(dir, tool);
		if (dir !== "" && existsSync(path) && statSync(path).isFile()) return path;
	}
	return undefined;
}

/** @param {string} word */
function quote(word) {
	return /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`;
}
