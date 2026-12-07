import { UserError } from "./errors.js";

/** @typedef {{ id: string, udid?: string, name: string, paired: boolean, transport?: string, tunnel?: string }} Phone */

/**
 * Picks the iPhone to install on from devicectl list devices --json-output. With wanted (a name, UDID or devicectl
 * identifier) it's that phone. Without, it's the one paired phone devicectl can reach, by cable before the local
 * network; two reachable the same way is an error, so a build never lands on the wrong phone.
 * @param {any} list
 * @param {string | undefined} wanted
 * @returns {Phone}
 */
export function pickPhone(list, wanted) {
	/** @type {Phone[]} */
	const phones = (list?.result?.devices ?? [])
		.filter((/** @type {any} */ d) => d.hardwareProperties?.platform === "iOS" && d.hardwareProperties?.reality === "physical")
		.map((/** @type {any} */ d) => ({
			id: d.identifier,
			udid: d.hardwareProperties?.udid,
			name: d.deviceProperties?.name ?? "(no name)",
			paired: d.connectionProperties?.pairingState === "paired",
			transport: d.connectionProperties?.transportType,
			tunnel: d.connectionProperties?.tunnelState,
		}));
	const known = phones.map((p) => `  ${p.name} (${p.udid ?? p.id})`).join("\n");

	if (wanted) {
		const matches = phones.filter((p) => p.id === wanted || p.udid === wanted || p.name === wanted);
		const [only, ...others] = matches;
		if (only !== undefined && others.length === 0) return only;
		if (matches.length > 1) throw new UserError(`More than one iPhone is named "${wanted}"; use its UDID:\n${known}`);
		throw new UserError(`No iPhone is "${wanted}". ${phones.length === 0 ? "devicectl knows no iPhones." : `devicectl knows:\n${known}`}`);
	}

	const reachable = phones.filter((p) => p.paired && p.transport && p.tunnel !== "unavailable");
	if (reachable.length === 0) {
		throw new UserError(
			`No iPhone is connected: plug it in, unlock it and trust this Mac.${phones.length === 0 ? "" : ` devicectl knows these, none reachable now:\n${known}`}`,
		);
	}
	const wired = reachable.filter((p) => p.transport === "wired");
	const pool = wired.length > 0 ? wired : reachable;
	const [first, ...rest] = pool;
	if (first !== undefined && rest.length === 0) return first;
	throw new UserError(
		`More than one iPhone is connected; pass --device or set OGIER_IOS_DEVICE to one of:\n${pool.map((p) => `  ${p.name} (${p.udid ?? p.id})`).join("\n")}`,
	);
}
