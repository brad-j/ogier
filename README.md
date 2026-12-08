# ogier

Install and toolchain checks shared by Brad's Tauri apps, so each app stops carrying its own copy of `install-mac.sh`, `ios.sh` and `doctor.sh`. It reads the app's name, bundle ID and Apple team from `src-tauri/tauri.conf.json`; the few things that differ between apps go in a small `ogier` field in the app's `package.json`.

Plain JavaScript checked by TypeScript (`checkJs`), no build step, Node 22.18 or later, no dependencies.

## Commands

Run in the app's directory (the one holding `src-tauri`) or anywhere below it.

| Command | What it does |
|---|---|
| `ogier doctor` | Reports the tools the app needs: Node against the app's `engines.node`, pnpm, Rust, the Tauri CLI; on a Mac, Xcode, and for iOS apps the iOS SDK, the Rust iOS target and the team id; on Linux, webkit2gtk. Installs nothing; exits 1 if something is missing. |
| `ogier install mac` | `pnpm install --frozen-lockfile`, `tauri build --bundles app`, quits the running copy (including a `tauri dev` one), replaces `/Applications/<productName>.app` and opens it. Ad hoc signed, not notarized. |
| `ogier install ios [--device <name or UDID>]` | Finds the phone first, then sets up the Xcode project (as `ios setup`), builds an archive, installs it with `devicectl` and opens it. Run it at the Mac, not over SSH: the keychain is locked there and signing fails. |
| `ogier ios setup` | Makes or refreshes `src-tauri/gen/apple` without building: Rust iOS targets, `pnpm install`, the app's `before` command, `tauri ios init` on first run, the app's own iOS icons, the push entitlement, and the Xcode fixes below. |

### Phone

With no `--device` (or `OGIER_IOS_DEVICE`), it's the one paired iPhone `devicectl` can reach, preferring a cable over the local network. Two phones reachable the same way is an error listing both, so a build never lands on the wrong one.

### Team id

The first of: `APPLE_DEVELOPMENT_TEAM`, `bundle.iOS.developmentTeam` in `src-tauri/tauri.ios.conf.json`, the same in `tauri.conf.json`, an `ios-team` file beside `src-tauri`. It must be 10 capital letters and digits. The convention is `tauri.conf.json`: the id isn't secret.

### Xcode fixes

Applied on every run to `project.pbxproj` and `project.yml`, and safe to repeat:

- The "Build Rust Code" phase gets the directories of `pnpm`, `node` and `cargo` at the front of its PATH. Xcode's build phases otherwise get a bare PATH.
- `ENABLE_USER_SCRIPT_SANDBOXING` is off. With it on, that phase can't read the Tauri CLI's options file.

## Using it in an app

In the app's `package.json` (the one beside `src-tauri`, with `@tauri-apps/cli` and a `"tauri": "tauri"` script):

```json
{
  "scripts": {
    "doctor": "ogier doctor",
    "install:mac": "ogier install mac",
    "install:ios": "ogier install ios"
  },
  "devDependencies": {
    "ogier": "github:brad-j/ogier#<commit>"
  },
  "ogier": {
    "ios": { "push": true }
  }
}
```

Then `pnpm run install:mac` or `pnpm run install:ios`. Keep the `run` for `doctor`: plain `pnpm doctor` is pnpm's own check, not the script.

### Settings

All optional, in the `ogier` field. An unknown key is an error, so a typo doesn't silently do nothing.

| Setting | Default | Meaning |
|---|---|---|
| `ios.push` | `false` | Add `aps-environment: development` to the iOS entitlements. Tauri has no setting for it. |
| `ios.before` | none | A shell command run in the app's directory after `pnpm install`, before the Xcode project is made, such as `sh scripts/fetch-assets.sh`. |
| `ios.debug` | `false` | Build a debug archive instead of a release one. |

## Development

```sh
pnpm install
pnpm check      # tsc, then node --test
```

Only the parts that don't need a Mac are tested here (phone picking, team id lookup, the Xcode fixes, finding the app). The installs themselves are checked by running them at the Mac. Open work is in [docs/plan.md](docs/plan.md).

## Where the behavior came from

Merged from needletail's `install-mac.sh`, `ios.sh` and `install-ios.sh`, Verin's `install.sh` and `ios.sh`, and damodred's `doctor.sh`. Where they differed:

- Phone before build, team id format check, and an error on two phones: from Verin. Cable first, and `--terminate-existing` on launch: from needletail.
- Release archive by default (needletail); Verin's debug build is `ios.debug`.
- The Xcode PATH and sandboxing fixes: from needletail. Verin never needed them, and they're harmless there.
- `ditto` instead of `cp -R` to install the .app, since it keeps the bundle's extended attributes and signature intact.
- The .app path comes from `cargo metadata`, so a Cargo workspace or `CARGO_TARGET_DIR` doesn't break it.
- App-specific doctor checks (damodred's Claude Code login, Pi lockstep) stay in the app.
