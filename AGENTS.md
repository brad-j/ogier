# ogier

Shared install and toolchain commands for Brad's Tauri apps. Read README.md first: it lists the commands, the app settings and where each behavior came from. Open work is in docs/plan.md.

- Plain JavaScript ES modules with JSDoc types, checked by `tsc` (`checkJs`). No build step and no runtime dependencies: apps install ogier from Git and run `bin/ogier.js` directly.
- Keep pure logic (phone picking, team id, Xcode text fixes, config reading) separate from the code that runs commands, and test it. Mac-only steps can't run on egwene; say so rather than claiming they work.
- Messages for Brad throw `UserError`: one plain sentence saying what's wrong and how to fix it.
- `pnpm check` before committing.
