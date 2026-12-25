export default {
    onRenderTokenHUD(hud, html) {
        const token = hud.object;
        const column = html.querySelector('div.left');
        if (!token || !column) return;

        const button = document.createElement('div');
        button.classList.add('control-icon');
        button.classList.toggle('active', this.hasRings(token.id));
        button.title = 'Toggle Combat Distances';
        button.innerHTML = '<i class="fas fa-circle-dot"></i>';

        button.addEventListener('click', (event) => {
            event.preventDefault();
            if (this.hasRings(token.id)) {
                this.removeRings(token.id);
            } else {
                this.createRings(token); // warns if no distances are configured
            }
            button.classList.toggle('active', this.hasRings(token.id));
        });

        column.append(button);
    },

    onUpdateToken(tokenDocument, changes) {
        const token = canvas.tokens.get(tokenDocument.id);
        if (!token || !this.hasRings(token.id)) return;

        if ('x' in changes || 'y' in changes) {
            const tokenCenter = {
                x: (changes.x ?? token.x) + (token.w / 2),
                y: (changes.y ?? token.y) + (token.h / 2)
            };

            // Reposition ring circles (fast path — just update CSS)
            document.querySelectorAll(`.range-ring[data-token-id="${token.id}"]`).forEach(ring => {
                ring.style.left = `${tokenCenter.x}px`;
                ring.style.top = `${tokenCenter.y}px`;
            });

            // Recreate fill cells (they depend on absolute canvas-grid alignment).
            // createGridHighlights bails out on its own if shading is 'none'.
            document.querySelectorAll(`.range-fill-cell[data-token-id="${token.id}"]`).forEach(el => el.remove());
            const sortedEntries = Object.entries(game.settings.get(this.ID, 'ranges'))
                .sort(([, a], [, b]) => a.distance - b.distance);
            this.createGridHighlights(token, sortedEntries, tokenCenter);
        }
    },

    onDeleteToken(tokenDocument) {
        document.querySelectorAll(`.range-ring[data-token-id="${tokenDocument.id}"], .range-fill-cell[data-token-id="${tokenDocument.id}"]`)
            .forEach(el => el.remove());
        this._activeRings.delete(tokenDocument.id);
    }
};
