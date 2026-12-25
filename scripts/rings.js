// Pure, Foundry-free helpers, kept top-level so they're testable without mocking canvas/game.
export function hexToRgba(color, alpha) {
    if (!color) return `rgba(0, 0, 0, ${alpha})`;
    if (color.startsWith('#')) {
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return color.replace(')', `, ${alpha})`).replace('rgb', 'rgba');
}

// Fixes issue #13: use the scene's real grid unit instead of a hardcoded '
// and drop the forced .0 on whole numbers, formatted for the active locale.
export function formatRingDistance(distance, units, locale) {
    const formatted = (parseFloat(distance) || 0).toLocaleString(locale, { maximumFractionDigits: 1 });
    return units ? `${formatted} ${units}` : formatted;
}

// Tabletop convention (5 ft = 1.5 m), so common ranges stay round numbers
const METERS_PER_FOOT = 0.3;

function normalizeUnit(units) {
    const unit = (units ?? '').trim().toLowerCase().replace(/\.$/, '');
    if (['ft', 'feet', 'foot', "'"].includes(unit)) return 'ft';
    if (['m', 'meter', 'meters', 'metre', 'metres'].includes(unit)) return 'm';
    return null;
}

// Convert a distance from scene units to the preferred display unit ('scene', 'ft' or 'm').
// Scenes measured in anything other than feet or meters keep their own units.
export function toDisplayUnits(distance, sceneUnits, displayUnits) {
    const from = normalizeUnit(sceneUnits);
    if (displayUnits === 'scene' || !from || from === displayUnits) return { distance, units: sceneUnits };
    return {
        distance: displayUnits === 'm' ? distance * METERS_PER_FOOT : distance / METERS_PER_FOOT,
        units: displayUnits
    };
}

// Given a cell's corner/vertex distances from the token center, return the
// innermost configured band the cell falls in (or null). Bands must be
// sorted ascending by distance.
export function pickBand(dists, bands, mode) {
    for (const band of bands) {
        const inMax = mode === 'full'
            ? dists.every(d => d <= band.maxRadiusPx)
            : dists.some(d => d <= band.maxRadiusPx);
        if (!inMax) continue;
        if (band.prevRadiusPx > 0 && dists.every(d => d <= band.prevRadiusPx)) continue;
        return band;
    }
    return null;
}

export default {
    createRings(token) {
        const currentRanges = game.settings.get(this.ID, 'ranges');
        if (Object.keys(currentRanges).length === 0) {
            ui.notifications.warn('No combat distances are configured. Please configure distances in the module settings.');
            return;
        }

        // #hud is transformed along with the canvas, so world coordinates only line up inside it
        const container = document.getElementById('hud');
        if (!container) return;

        const tokenCenter = {
            x: token.x + (token.w / 2),
            y: token.y + (token.h / 2)
        };

        this.removeRings(token.id);

        const sortedEntries = Object.entries(this.ranges).sort(([, a], [, b]) => a.distance - b.distance);

        // Append fill cells first so they render beneath the ring circles.
        // One pass over the grid for all rings combined (see createGridHighlights).
        this.createGridHighlights(token, sortedEntries, tokenCenter);

        const rings = sortedEntries.map(([rangeKey, rangeData], index) => {
            const gridDistance = rangeData.distance / canvas.scene.grid.distance;
            const diameter = gridDistance * 2 * canvas.grid.size;

            const ring = document.createElement('div');
            ring.dataset.tokenId = token.id;
            ring.classList.add('range-ring', rangeKey);
            ring.style.width = `${diameter}px`;
            ring.style.height = `${diameter}px`;
            ring.style.left = `${tokenCenter.x}px`;
            ring.style.top = `${tokenCenter.y}px`;

            // Apply color with opacity, falling back to defaults then black
            let color = rangeData.color
                || (index < 5 ? this.DEFAULTS.ranges[rangeKey]?.color : null)
                || '#000000';

            ring.style.borderColor = hexToRgba(color, 0.5);

            const label = document.createElement('span');
            label.classList.add('range-label');
            const display = toDisplayUnits(rangeData.distance, canvas.scene?.grid?.units, game.settings.get(this.ID, 'displayUnits'));
            const distanceLabel = formatRingDistance(display.distance, display.units, game.i18n.lang);
            label.textContent = `${rangeData.label} (${distanceLabel})`;
            ring.appendChild(label);

            return ring;
        });

        rings.forEach(ring => container.appendChild(ring));
        this._activeRings.add(token.id);
    },

    // sortedEntries: [rangeKey, rangeData][] ascending by distance.
    // Scans the grid once for every configured ring combined instead of once
    // per ring. The old code re-walked and re-fetched grid geometry for the
    // same inner cells once per ring, up to 5x redundant work per move.
    createGridHighlights(token, sortedEntries, tokenCenter) {
        const mode = game.settings.get(this.ID, 'gridShading');
        if (mode === 'none' || sortedEntries.length === 0) return;

        const container = document.getElementById('hud');
        if (!container) return;

        const gridSize = canvas.grid.size;
        const gridDistance = canvas.scene.grid.distance;
        const isSquare = canvas.grid.type === 1; // canvas.grid.type: 0=gridless, 1=square, 2-5=hex

        const bands = sortedEntries.map(([rangeKey, rangeData], index) => ({
            rangeKey,
            maxRadiusPx: (rangeData.distance / gridDistance) * gridSize,
            prevRadiusPx: index > 0 ? (sortedEntries[index - 1][1].distance / gridDistance) * gridSize : 0,
            fillColor: hexToRgba(rangeData.color, 0.15)
        }));

        const maxCells = Math.ceil(bands[bands.length - 1].maxRadiusPx / gridSize) + 1;
        const tokenGridPos = canvas.grid.getOffset(tokenCenter);
        const fragment = document.createDocumentFragment(); // batch inserts, one DOM write instead of N

        for (let di = -maxCells; di <= maxCells; di++) {
            for (let dj = -maxCells; dj <= maxCells; dj++) {
                const cellOffset = { i: tokenGridPos.i + di, j: tokenGridPos.j + dj };
                const cellPos = canvas.grid.getTopLeftPoint(cellOffset);

                let checkPoints;
                if (isSquare) {
                    checkPoints = [
                        { x: cellPos.x,            y: cellPos.y },
                        { x: cellPos.x + gridSize, y: cellPos.y },
                        { x: cellPos.x + gridSize, y: cellPos.y + gridSize },
                        { x: cellPos.x,            y: cellPos.y + gridSize }
                    ];
                } else {
                    const hexCenter = canvas.grid.getCenterPoint(cellOffset);
                    const pts = canvas.grid.getShape()?.points;
                    if (pts?.length) {
                        checkPoints = [];
                        for (let k = 0; k + 1 < pts.length; k += 2) {
                            checkPoints.push({ x: hexCenter.x + pts[k], y: hexCenter.y + pts[k + 1] });
                        }
                    } else {
                        // Fallback: approximate hex with 6 points on a circle
                        const r = gridSize / 2;
                        checkPoints = Array.from({ length: 6 }, (_, i) => ({
                            x: hexCenter.x + r * Math.cos(i * Math.PI / 3),
                            y: hexCenter.y + r * Math.sin(i * Math.PI / 3)
                        }));
                    }
                }

                const dists = checkPoints.map(p => Math.hypot(p.x - tokenCenter.x, p.y - tokenCenter.y));
                const band = pickBand(dists, bands, mode);
                if (!band) continue;

                const cell = document.createElement('div');
                cell.classList.add('range-fill-cell', band.rangeKey);
                cell.dataset.tokenId = token.id;
                cell.style.left = `${cellPos.x}px`;
                cell.style.top = `${cellPos.y}px`;
                cell.style.width = `${gridSize}px`;
                cell.style.height = `${gridSize}px`;
                cell.style.backgroundColor = band.fillColor;
                fragment.appendChild(cell);
            }
        }

        container.appendChild(fragment);
    },

    removeRings(tokenId) {
        document.querySelectorAll(`.range-ring[data-token-id="${tokenId}"], .range-fill-cell[data-token-id="${tokenId}"]`)
            .forEach(el => el.remove());

        const token = canvas.tokens.get(tokenId);
        if (token) this._activeRings.delete(tokenId);
    },

    hasRings(tokenId) {
        return this._activeRings.has(tokenId);
    }
};
