import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { atLeast, minimum } from "../src/doctor.js";
import { findApp, readOptions } from "../src/app.js";
import { UserError } from "../src/errors.js";
import { findTeam } from "../src/team.js";

const dir = mkdtempSync(join(tmpdir(), "ogier-test-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** @param {string} path @param {unknown} value */
const put = (path, value) => {
	mkdirSync(dirname(join(dir, path)), { recursive: true });
	writeFileSync(join(dir, path), typeof value === "string" ? value : JSON.stringify(value));
};

// A pnpm workspace with the app in apps/demo, as Verin is laid out.
put("pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
put("apps/demo/package.json", { name: "demo", scripts: { tauri: "tauri" }, ogier: { ios: { push: true } } });
put("apps/demo/src-tauri/tauri.conf.json", { productName: "Demo", identifier: "io.bradjohnson.demo.app", bundle: { iOS: { developmentTeam: "ABCDE12345" } } });
put("apps/demo/src-tauri/Cargo.toml", '[package]\nname = "demo-app"\nversion = "0.1.0"\n\n[lib]\nname = "demo_lib"\n');
mkdirSync(join(dir, "apps/demo/src/deep"), { recursive: true });

test("finds the app from below it, and the workspace above it", () => {
	const app = findApp(join(dir, "apps/demo/src/deep"));
	assert.equal(app.root, join(dir, "apps/demo"));
	assert.equal(app.workspace, dir);
	assert.equal(app.productName, "Demo");
	assert.deepEqual(app.processNames, ["Demo", "demo-app"]);
	assert.equal(app.hasIos, true);
	assert.equal(app.options.ios.push, true);
	assert.equal(app.options.ios.debug, false);
});

test("outside an app is an error", () => {
	assert.throws(() => findApp(tmpdir()), UserError);
});

test("options: defaults, and typos are errors", () => {
	assert.deepEqual(readOptions(undefined), { ios: { push: false, debug: false } });
	assert.deepEqual(readOptions({ ios: { before: "sh scripts/fetch.sh", debug: true } }), { ios: { before: "sh scripts/fetch.sh", push: false, debug: true } });
	assert.throws(() => readOptions({ ios: { pushh: true } }), /isn't a setting/);
	assert.throws(() => readOptions({ mac: {} }), /isn't a setting/);
	assert.throws(() => readOptions({ ios: { push: "yes" } }), /true or false/);
	assert.throws(() => readOptions([]), /an object/);
});

test("team id: env first, then the iOS config, the main config and ios-team", () => {
	const app = findApp(join(dir, "apps/demo"));
	assert.deepEqual(findTeam(app, {}), { team: "ABCDE12345", source: "src-tauri/tauri.conf.json" });
	assert.deepEqual(findTeam(app, { APPLE_DEVELOPMENT_TEAM: "ZZZZZ99999" }), { team: "ZZZZZ99999", source: "APPLE_DEVELOPMENT_TEAM" });
	assert.deepEqual(findTeam({ ...app, iosConf: { bundle: { iOS: { developmentTeam: "YYYYY88888" } } } }, {}), {
		team: "YYYYY88888",
		source: "src-tauri/tauri.ios.conf.json",
	});
	const bad = findTeam(app, { APPLE_DEVELOPMENT_TEAM: "abc" });
	assert.ok("problem" in bad && /10 capital letters/.test(bad.problem));
	const bare = { ...app, conf: {} };
	assert.ok("problem" in findTeam(bare, {}));
	put("apps/demo/ios-team", "QQQQQ77777\n");
	assert.deepEqual(findTeam(bare, {}), { team: "QQQQQ77777", source: "ios-team" });
});

test("node version floors", () => {
	assert.deepEqual(minimum(">=22.18"), [22, 18, 0]);
	assert.equal(minimum("^22"), undefined);
	assert.equal(atLeast("22.23.4", [22, 18]), true);
	assert.equal(atLeast("22.17.9", [22, 18]), false);
	assert.equal(atLeast("24.0.0", [22, 18, 0]), true);
	assert.equal(atLeast("24.23.0", [24, 23, 0]), true);
});
