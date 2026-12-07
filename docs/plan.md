# Plan

## Now
### mac-run: First real installs at the Mac
Kind: step
Run `ogier install mac` and `ogier install ios` from needletail at the Mac, with the phone on a cable, and `ogier doctor` there. Nothing Mac-only has run yet: `devicectl`'s JSON fields, `ditto`, `cargo metadata`'s target directory and the Xcode fixes against a real `tauri ios init` project are all untested. Fix what breaks here before any app switches over.

## Next
### adopt-apps: Switch the apps to ogier
Kind: step · Needs: publish, mac-run
needletail, Verin, damodred and the two toteroad spikes: add the dependency and scripts from the README, set `ogier` options (needletail and Verin `ios.push`, Verin `ios.debug` unless release works for it, offline-map `ios.before: "sh scripts/fetch-assets.sh"`), move Verin's team id from `ios-team` into `tauri.conf.json`, and delete the copied scripts. damodred keeps its own doctor for Claude Code and the Pi lockstep, calling `ogier doctor` first.

### check-command: ogier check, for drift from the conventions
Kind: step
Reports where an app differs from the agreed base: pinned Tauri versions (`@tauri-apps/cli`, `tauri`, `tauri-build`), bundle ID pattern (`io.bradjohnson.<app>.app`), Node floor and `packageManager`, `bundle.active` with `targets: ["app"]` and `signingIdentity: "-"`, a full icon list. Settle node-floor first.

### new-command: ogier new, to start an app on the base
Kind: step · Needs: check-command
Scaffolds a Tauri app that passes `ogier check`: the pinned versions, the ogier scripts, DESIGN.md and PRODUCT.md from tar-valon, and a docs/plan.md.

## Questions
### publish: Push ogier to a private GitHub repo?
Kind: question
Apps on the Mac need to install ogier, and a `link:` path only works where the westwood layout matches. The proposal is a private `brad-j/ogier`, pinned by commit in each app (`github:brad-j/ogier#<sha>`), and a line in tar-valon's `repos/tools.md`.

### node-floor: One Node floor for every app?
Kind: question
needletail requires Node 24.23 and downloads it through `devEngines`; Verin and damodred require 22.18. ogier itself runs on 22.18. The proposal is 24 everywhere, with `devEngines`.

## Later

## Done
### install-commands: doctor, install mac, install ios, ios setup
Kind: step · Done: 2026-12-07
The four commands, merged from the apps' scripts as the README describes, with tests for the parts that don't need a Mac.
