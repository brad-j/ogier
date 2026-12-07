import assert from "node:assert/strict";
import { test } from "node:test";
import { patchPbxproj, patchProjectYml } from "../src/xcode.js";

const tools = "/opt/homebrew/bin:/Users/brad/.cargo/bin";

// The shapes Tauri 2's template (crates/tauri-cli/templates/mobile/ios/project.yml) and XcodeGen produce.
const pbxproj = [
	"\t\tbuildSettings = {",
	"\t\t\tENABLE_USER_SCRIPT_SANDBOXING = YES;",
	"\t\t};",
	"\t\t\tshellScript = \"pnpm tauri ios xcode-script -v --platform \\\"${PLATFORM_DISPLAY_NAME:?}\\\" --configuration \\\"${CONFIGURATION:?}\\\" ${FORCE_COLOR} ${ARCHS:?}\\n\";",
].join("\n");

const projectYml = [
	"    settings:",
	"      base:",
	"        ENABLE_BITCODE: false",
	"        ARCHS: [arm64]",
	"    preBuildScripts:",
	"      - script: |",
	'          pnpm tauri ios xcode-script -v --platform "${PLATFORM_DISPLAY_NAME:?}" ${ARCHS:?}',
	"        name: Build Rust Code",
].join("\n");

test("pbxproj: PATH goes in front of the Rust step, and sandboxing goes off", () => {
	const out = patchPbxproj(pbxproj, tools);
	assert.match(out, /shellScript = "export PATH=\\"\/opt\/homebrew\/bin:\/Users\/brad\/.cargo\/bin:\$PATH\\"\\npnpm tauri ios xcode-script -v/);
	assert.match(out, /ENABLE_USER_SCRIPT_SANDBOXING = NO;/);
	assert.doesNotMatch(out, /= YES;/);
});

test("pbxproj: a second run changes nothing, and a new PATH replaces the old", () => {
	const once = patchPbxproj(pbxproj, tools);
	assert.equal(patchPbxproj(once, tools), once);
	const moved = patchPbxproj(once, "/usr/local/bin");
	assert.equal(moved.match(/export PATH=/g)?.length, 1);
	assert.match(moved, /export PATH=\\"\/usr\/local\/bin:\$PATH\\"\\npnpm tauri/);
});

test("project.yml: PATH goes on its own line in the block, and sandboxing goes off", () => {
	const out = patchProjectYml(projectYml, tools);
	assert.match(out, /\n {10}export PATH="\/opt\/homebrew\/bin:\/Users\/brad\/.cargo\/bin:\$PATH"\n {10}pnpm tauri ios xcode-script/);
	assert.match(out, /\n {8}ENABLE_BITCODE: false\n {8}ENABLE_USER_SCRIPT_SANDBOXING: false\n/);
	assert.match(out, /- script: \|\n/);
});

test("project.yml: a second run changes nothing, and a new PATH replaces the old", () => {
	const once = patchProjectYml(projectYml, tools);
	assert.equal(patchProjectYml(once, tools), once);
	const moved = patchProjectYml(once, "/usr/local/bin");
	assert.equal(moved.match(/export PATH=/g)?.length, 1);
});

test("project.yml: an inline script line is left alone", () => {
	const inline = "      - script: pnpm tauri ios xcode-script -v\n";
	assert.equal(patchProjectYml(inline, tools), inline);
});
