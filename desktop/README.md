# Burrow

A personal macOS GUI for this fork of the [Mole](https://github.com/tw93/Mole) CLI.
Electron + React + TypeScript. It is a thin layer over the CLI: every action runs
`mole`/`mo` and reads its `--json` or `--dry-run` output, so the CLI keeps all of
its safety checks.

Named "Burrow" because Mole's [TRADEMARK.md](../TRADEMARK.md) asks forks not to
reuse the Mole name or logo. For personal use only.

## What each screen does

| Screen | CLI it runs | Notes |
| --- | --- | --- |
| Status | `mole status --json` (polled) | Health score, CPU cores, memory, disks, network, battery, top processes |
| Clean | `mole clean --dry-run`, then `mole clean` | Preview read from `~/.config/mole/clean-list.txt`, grouped by category, reveal any row in Finder. Real clean asks for confirmation first |
| Disk | `mole analyze --json [path]` | Drill-down by folder, largest files, reveal or move to Trash (home folder only, native confirm) |
| Apps | `mole uninstall --list` | Search and select apps; preview and uninstall **open in Terminal** |
| Maintenance | `mole optimize [--dry-run]`, `mole purge --dry-run`, `mole installer --dry-run` | Optimize runs in-app; purge/installer removal opens in Terminal to pick items |
| History | `mole history --json` | Sessions and the deletion audit log |

### Design

- Floating glass sidebar and translucent window (vibrancy), capsule controls, concentric corner radii, light and dark mode.
- Spring animations: page transitions, a sliding selection pill, count-up numbers, staggered cards, animated expand/collapse, sheet-style confirmations. Respects Reduce Motion.
- Real progress, not spinners: Mole prints `➤ <step>` for every clean section and optimize task. Burrow knows the planned order (clean's sections, optimize's list from `lib/optimize/catalog.sh`), so it shows "Step 4 of 14 · Browsers" with step chips, elapsed time and the latest output line.
- One Mole command at a time, app-wide. A floating activity capsule follows a running task to other screens and shows the result when it ends.
- Skeleton loading states, real Finder icons in Apps, a custom app icon (`build/icon.svg`, rendered to `build/icon.png`).
- Shortcuts: ⌘1–⌘6 switch screens, ⌘, opens Settings.

### Why some actions open Terminal

Burrow runs Mole without a terminal attached. In that mode Mole:

- cleans **user-level** items automatically and **skips system caches** that need sudo
  (unless a sudo session is already cached);
- **refuses real uninstalls**, because it requires you to review leftovers interactively
  (`.claude/rules/uninstall.md`: "Confirmation needs a real terminal").

So uninstall, full system clean, purge/installer selection and whitelist editing
hand off to Terminal.app with the exact `mole …` command, where Mole asks for your
password or confirmation itself. This was a deliberate choice: Burrow never works around
Mole's confirmations.

## Run it on your Mac

Requirements: macOS 12+, Node 20+, Go (for the fork's helpers).

```bash
# 1. Build the fork's Go helpers (Status and Disk need them)
cd /path/to/Mole
make build

# 2. Install and start the app in dev mode (hot reload)
cd desktop
npm install
npm run dev
```

Build an installer for yourself:

```bash
npm run dist           # → desktop/release/Burrow-<version>-<arch>.dmg
```

Open the DMG and drag Burrow to Applications. The installed app adds itself as a
login item on first launch; turn that off in Settings → General → Open at login
(or System Settings → General → Login Items). Dev mode never registers a login item.

The app is unsigned. A DMG you built yourself is not quarantined, so it opens
normally; a copy downloaded from elsewhere needs right-click → Open once.
`npm run package` builds only the `.app` folder, for quick checks.

### Which `mole` it uses

1. A custom path from Settings, if set.
2. The fork it was built from (`<repo>/mole`, baked in at build time). Edits to the
   fork's shell scripts show up in the GUI immediately.
3. An installed `mo` in `/opt/homebrew/bin`, `/usr/local/bin` or `~/.local/bin`.

## Develop without a Mac

```bash
npm run dev:web
```

Opens the UI in a browser against sample data (`src/mock.ts`). Nothing touches the disk.

## Layout

```
electron/main.ts      window, IPC handlers, settings
electron/mole.ts      locating mole, running JSON commands, streaming tasks, Terminal handoff
electron/preload.ts   typed bridge exposed as window.burrow
src/shared/           types mirroring the CLI's JSON + clean-list parser
src/views/            one file per screen
src/mock.ts           browser-only fake backend
```
