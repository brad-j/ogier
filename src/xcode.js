// Fixes to the Xcode project Tauri generates (src-tauri/gen/apple). Each is applied to project.pbxproj and to
// project.yml, which Tauri can regenerate the project from, and running them twice changes nothing.

/**
 * Xcode's build phases get a bare PATH, so the "Build Rust Code" step can't find pnpm, node or cargo. Puts the given
 * directories at the front of that step's PATH, replacing an earlier export. Also turns off user script sandboxing,
 * which Xcode's recommended settings turn on and which stops that step reading the Tauri CLI's options file.
 * @param {string} text
 * @param {string} toolsPath
 */
export function patchPbxproj(text, toolsPath) {
	return text
		.replace(
			/shellScript = "(?:export PATH=[^\n]*?\\n)?([^"\n]*? ios xcode-script)/g,
			(_match, command) => `shellScript = "export PATH=\\"${toolsPath}:$PATH\\"\\n${command}`,
		)
		.replaceAll("ENABLE_USER_SCRIPT_SANDBOXING = YES;", "ENABLE_USER_SCRIPT_SANDBOXING = NO;");
}

/**
 * The same fixes in project.yml.
 * @param {string} text
 * @param {string} toolsPath
 */
export function patchProjectYml(text, toolsPath) {
	let out = text.replace(
		/^([ \t]*)(?:export PATH=.*\n[ \t]*)?((?!- )\S[^\n]* ios xcode-script)/m,
		(_match, indent, command) => `${indent}export PATH="${toolsPath}:$PATH"\n${indent}${command}`,
	);
	if (!out.includes("ENABLE_USER_SCRIPT_SANDBOXING")) {
		out = out.replace(/^([ \t]*)ENABLE_BITCODE: false$/m, (_match, indent) => `${indent}ENABLE_BITCODE: false\n${indent}ENABLE_USER_SCRIPT_SANDBOXING: false`);
	}
	return out;
}
