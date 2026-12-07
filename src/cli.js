import { findApp } from "./app.js";
import { doctor } from "./doctor.js";
import { UserError } from "./errors.js";
import { installIos, setupIos } from "./ios.js";
import { installMac } from "./mac.js";

const USAGE = `ogier: install and check Brad's Tauri apps. Run it in the app's directory (the one holding src-tauri) or below.

  ogier doctor                  report the tools the app needs; installs nothing
  ogier install mac             build the .app and replace the copy in /Applications
  ogier install ios [--device <name or UDID>]
                                build for iPhone and install on the connected phone
  ogier ios setup               make or refresh the Xcode project, without building

OGIER_IOS_DEVICE picks the phone as --device does. APPLE_DEVELOPMENT_TEAM overrides the app's team id.`;

/**
 * @param {string[]} argv
 * @returns {Promise<number>}
 */
export async function main(argv) {
	try {
		/** @type {string[]} */
		const words = [];
		/** @type {string | undefined} */
		let device;
		for (let i = 0; i < argv.length; i++) {
			const arg = argv[i] ?? "";
			if (arg === "-h" || arg === "--help") {
				console.log(USAGE);
				return 0;
			}
			if (arg === "--device") {
				device = argv[++i];
				if (!device) throw new UserError("--device needs a phone's name or UDID.");
			} else if (arg.startsWith("--device=")) device = arg.slice("--device=".length);
			else if (arg.startsWith("-")) throw new UserError(`Unknown option ${arg}.\n\n${USAGE}`);
			else words.push(arg);
		}
		const command = words.join(" ");
		if (command === "" || command === "help") {
			console.log(USAGE);
			return 0;
		}
		if (device !== undefined && command !== "install ios") throw new UserError("--device goes with ogier install ios.");

		switch (command) {
			case "doctor":
				return doctor(findApp(process.cwd()));
			case "install mac":
				await installMac(findApp(process.cwd()));
				return 0;
			case "install ios":
				installIos(findApp(process.cwd()), device);
				return 0;
			case "ios setup":
				setupIos(findApp(process.cwd()));
				return 0;
			default:
				throw new UserError(`Unknown command "${command}".\n\n${USAGE}`);
		}
	} catch (error) {
		if (error instanceof UserError) {
			console.error(`ogier: ${error.message}`);
			return 1;
		}
		throw error;
	}
}
