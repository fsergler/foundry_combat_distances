# scripts/CLAUDE.md

## combat-distances.js
Entry point. Merges the other four files' method objects onto the `CombatDistances` class and wires up `Hooks`.

## rings.js
Draws/removes the range rings and grid-cell shading. Rings and cells are plain absolutely-positioned `<div>`s appended to `#hud` (not PIXI), cheaper to move than restyling canvas graphics, and they render above the canvas via the HUD layer's stacking context. `createGridHighlights` scans the grid once for all configured rings, not once per ring. See the comment on that function before changing its loop structure back.

## token-events.js
Token HUD button + `updateToken`/`deleteToken` hook handlers. Ring circles are repositioned via CSS on move; grid-shading cells are destroyed and rebuilt because they're anchored to world coordinates, not to the token.

## settings.js / settings-panel.js
`settings.js` registers the `ranges`, `gridShading` and `displayUnits` client settings and the `G` keybinding. `settings-panel.js` injects the ring-editing UI directly into core's own Settings Config app (via the `renderSettingsConfig` hook) as raw HTML strings. There is no separate config `Application`/template; don't reintroduce one without deleting this file's UI first.
