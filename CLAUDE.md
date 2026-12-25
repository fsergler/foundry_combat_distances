# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A **Foundry VTT module** (`combat-distances`) that displays configurable combat distance rings around tokens. Targets Foundry VTT v14+ (`v14` branch); `main` is frozen at 1.3.0 for v13. No build step required — plain JavaScript loaded directly as an ES module.

## Development

To develop, symlink or copy this repo into Foundry's `Data/modules/combat-distances/` directory, enable it in a world, and reload Foundry (F5) after edits. There is no build system, no npm, and no test framework; `node scripts/rings.test.mjs` checks the pure helpers in `rings.js`.

## Architecture

`scripts/combat-distances.js` is the sole entry point (see [scripts/CLAUDE.md](scripts/CLAUDE.md)).

The module registers settings on `init`, hooks into token lifecycle events (`renderTokenHUD`, `updateToken`, `deleteToken`), and draws each ring/grid-cell as an absolutely-positioned `<div>` appended to the HUD layer (not PIXI). Ring configurations are persisted via `game.settings` under the namespace `combat-distances`.

`module.json` is the Foundry manifest — the `id` field (`combat-distances`) doubles as the settings namespace throughout the code and must match the directory name.
