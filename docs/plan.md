# Plan

## Now
## Next
### adopt-apps: Switch the apps to ogier
Kind: step
damodred and the two toteroad spikes: add the dependency and scripts from the README, set `ogier` options (offline-map `ios.before: "sh scripts/fetch-assets.sh"`), and delete the copied scripts. damodred keeps its own doctor for Claude Code and the Pi lockstep, calling `ogier doctor` first.

Verin is done (verin `f80548e`, pinned at `a9a6bf4`): `ios.push` and `ios.debug`, team id `8J5BGPM5P2` in `tauri.conf.json` (taken from needletail; Verin's `ios-team` file is on the Mac only). At the Mac, the private Git dependency installed and `pnpm run install:mac` worked (Brad, 2026-12-07). Still to run there: `pnpm run install:ios`, which also shows whether the team id is right.

needletail is done (needletail, pinned at `a9a6bf4`): `ios.push`; its team id was already in `tauri.conf.json`. Still to run at the Mac: `pnpm run install:mac` and `pnpm run install:ios`.

### check-command: ogier check, for drift from the conventions
Kind: step
Reports where an app differs from the agreed base: pinned Tauri versions (`@tauri-apps/cli`, `tauri`, `tauri-build`), bundle ID pattern (`io.bradjohnson.<app>.app`), Node floor and `packageManager`, `bundle.active` with `targets: ["app"]` and `signingIdentity: "-"`, a full icon list. Settle node-floor first.

### new-command: ogier new, to start an app on the base
Kind: step · Needs: check-command
Scaffolds a Tauri app that passes `ogier check`: the pinned versions, the ogier scripts, DESIGN.md and PRODUCT.md from tar-valon, and a docs/plan.md.

### doctor-linux-webkit: doctor on Linux for Mac-only apps
Kind: step
On egwene `ogier doctor` in Verin fails on webkit2gtk, though Verin builds only for macOS and iOS. Skip the Linux build check for such apps (no Linux bundle target, or an `ogier` setting), or report it without failing.

## Questions
### node-floor: One Node floor for every app?
Kind: question
needletail requires Node 24.23 and downloads it through `devEngines`; Verin and damodred require 22.18. ogier itself runs on 22.18. The proposal is 24 everywhere, with `devEngines`.

## Later

## Done
### mac-run: First real installs at the Mac
Kind: step · Done: 2026-12-07
Brad ran `ogier doctor`, `install mac` and `install ios` from needletail at the Mac, and all three worked.

### publish: Push ogier to a private GitHub repo?
Kind: question · Done: 2026-12-07
Yes: private `brad-j/ogier`, pinned by commit in each app (`github:brad-j/ogier#<sha>`), listed in tar-valon's `repos/tools.md`.

### install-commands: doctor, install mac, install ios, ios setup
Kind: step · Done: 2026-12-07
The four commands, merged from the apps' scripts as the README describes, with tests for the parts that don't need a Mac.
