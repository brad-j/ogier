import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const TEAM_FORMAT = /^[A-Z0-9]{10}$/;

/**
 * The Apple team id that signs the iPhone build, from the first place that has one: APPLE_DEVELOPMENT_TEAM, then
 * bundle.iOS.developmentTeam in tauri.ios.conf.json, then in tauri.conf.json, then an ios-team file beside src-tauri.
 * @param {{ root: string, conf: any, iosConf: any }} app
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ team: string, source: string } | { problem: string }}
 */
export function findTeam(app, env) {
	const teamFile = join(app.root, "ios-team");
	/** @type {[string, unknown][]} */
	const sources = [
		["APPLE_DEVELOPMENT_TEAM", env.APPLE_DEVELOPMENT_TEAM],
		["src-tauri/tauri.ios.conf.json", app.iosConf?.bundle?.iOS?.developmentTeam],
		["src-tauri/tauri.conf.json", app.conf?.bundle?.iOS?.developmentTeam],
		["ios-team", existsSync(teamFile) ? readFileSync(teamFile, "utf8") : undefined],
	];
	for (const [source, value] of sources) {
		if (typeof value !== "string" || value.trim() === "") continue;
		const team = value.trim();
		if (!TEAM_FORMAT.test(team)) return { problem: `The team id in ${source} should be 10 capital letters and digits, not "${team}".` };
		return { team, source };
	}
	return {
		problem:
			"No Apple team id. Set bundle.iOS.developmentTeam in src-tauri/tauri.conf.json to the 10 characters under Membership details on developer.apple.com, or set APPLE_DEVELOPMENT_TEAM.",
	};
}
