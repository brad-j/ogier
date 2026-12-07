import assert from "node:assert/strict";
import { test } from "node:test";
import { pickPhone } from "../src/devices.js";
import { UserError } from "../src/errors.js";

/** @param {string} name @param {string} udid @param {Record<string, string>} connection @param {Record<string, string>} [hardware] */
const device = (name, udid, connection, hardware = {}) => ({
	identifier: `ID-${udid}`,
	deviceProperties: { name },
	hardwareProperties: { platform: "iOS", reality: "physical", udid, ...hardware },
	connectionProperties: connection,
});
const wired = { pairingState: "paired", transportType: "wired", tunnelState: "connected" };
const wifi = { pairingState: "paired", transportType: "localNetwork", tunnelState: "disconnected" };
const away = { pairingState: "paired", tunnelState: "unavailable" };
/** @param {any[]} devices */
const list = (devices) => ({ result: { devices } });

test("picks the one reachable phone", () => {
	const phone = pickPhone(list([device("Brad's iPhone", "U1", wifi), device("Old", "U2", away)]), undefined);
	assert.equal(phone.id, "ID-U1");
	assert.equal(phone.name, "Brad's iPhone");
});

test("prefers the phone on a cable", () => {
	assert.equal(pickPhone(list([device("A", "U1", wifi), device("B", "U2", wired)]), undefined).id, "ID-U2");
});

test("refuses to guess between two phones reachable the same way", () => {
	assert.throws(() => pickPhone(list([device("A", "U1", wifi), device("B", "U2", wifi)]), undefined), (e) => e instanceof UserError && /A \(U1\)/.test(e.message));
});

test("skips simulators, other platforms and unpaired phones", () => {
	const devices = [
		device("Sim", "S1", wired, { reality: "virtual" }),
		device("Watch", "W1", wired, { platform: "watchOS" }),
		device("Stranger", "U3", { ...wired, pairingState: "unpaired" }),
	];
	assert.throws(() => pickPhone(list(devices), undefined), (e) => e instanceof UserError && /No iPhone is connected/.test(e.message));
});

test("a wanted phone matches by name, UDID or identifier", () => {
	const devices = list([device("A", "U1", wifi), device("B", "U2", away)]);
	assert.equal(pickPhone(devices, "B").id, "ID-U2");
	assert.equal(pickPhone(devices, "U2").id, "ID-U2");
	assert.equal(pickPhone(devices, "ID-U1").id, "ID-U1");
	assert.throws(() => pickPhone(devices, "C"), (e) => e instanceof UserError && /No iPhone is "C"/.test(e.message));
});

test("no devices at all", () => {
	assert.throws(() => pickPhone({}, undefined), UserError);
});
