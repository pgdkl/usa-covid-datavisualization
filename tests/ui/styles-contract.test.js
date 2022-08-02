import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const STYLES_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../src/styles');

/**
 * Read one stylesheet from src/styles.
 *
 * @param {string} name - File name.
 * @returns {string} File contents.
 */
function readStyle(name) {
    return readFileSync(join(STYLES_DIR, name), 'utf8');
}

const base = readStyle('base.css');
const layout = readStyle('layout.css');
const components = readStyle('components.css');
const charts = readStyle('charts.css');
const all = `${base}\n${layout}\n${components}\n${charts}`;

describe('stylesheet contract', () => {
    it('defines a cohesive token system and consumes it through CSS variables', () => {
        for (const token of [
            '--color-navy-900',
            '--color-navy-950',
            '--color-page',
            '--color-surface',
            '--color-ink:',
            '--color-ink-muted:',
            '--color-accent:',
            '--color-usa:',
            '--font-sans:',
            '--radius-lg:',
            '--shadow-md:',
            '--container-max:',
            '--transition-base:',
        ]) {
            expect(base).toContain(token);
        }
        expect(all.match(/var\(--/g)?.length ?? 0).toBeGreaterThan(120);
    });

    it('uses custom breakpoints from 1440px down to 360px without external assets', () => {
        for (const width of [1024, 900, 760, 640, 560, 520, 480]) {
            expect(all).toContain(`max-width: ${width}px`);
        }
        expect(all).not.toMatch(/@import/);
        expect(all).not.toMatch(/url\(\s*['"]?https?:/i);
        expect(all).not.toMatch(/@font-face/);
        expect(all).not.toContain('expression(');
        // No fixed pixel widths that would force horizontal scrolling on 360px screens.
        for (const match of all.matchAll(/(?<![-\w])width:\s*(\d+)px/g)) {
            expect(Number(match[1]), `width: ${match[1]}px in ${all.slice(match.index - 60, match.index + 20)}`).toBeLessThanOrEqual(320);
        }
    });

    it('ships accessible focus, reduced-motion and high-contrast rules', () => {
        expect(base).toContain(':focus-visible');
        expect(base).toContain('outline: 3px solid var(--color-accent)');
        expect(base).toContain('@media (prefers-reduced-motion: reduce)');
        expect(base).toContain('@media (prefers-contrast: more)');
        expect(base).toContain('.visually-hidden');
        expect(base).toContain('.skip-link');
        expect(base).toContain('[hidden]');
        expect(charts).toContain('@media (forced-colors: active)');
        expect(charts).toContain('forced-color-adjust: none');
    });

    it('keeps touch targets at least 44px on key controls', () => {
        const componentTargets = components.match(/min-height:\s*44px/g) || [];
        expect(componentTargets.length).toBeGreaterThanOrEqual(4);
        expect(components).toContain('.btn');
        expect(components).toContain('.select');
        expect(components).toContain('.switch');
        expect(charts).toContain('min-height: 44px');
    });

    it('contains print styles for the shell, cards and charts', () => {
        const printBlocks = all.match(/@media print/g) || [];
        expect(printBlocks.length).toBeGreaterThanOrEqual(3);
        expect(layout).toContain('.hero');
        expect(layout).toMatch(/@media print[\s\S]*?\.dashboard__secondary/);
        expect(components).toMatch(/@media print[\s\S]*?\.controls[\s\S]*?display: none/);
        expect(charts).toMatch(/@media print[\s\S]*?\.chart-tooltip[\s\S]*?display: none/);
    });

    it('styles the core chart, control and state building blocks', () => {
        for (const selector of [
            '.line-chart__svg',
            '.chart-overlay:focus-visible',
            '.chart-tooltip',
            '.chart-tooltip--flip',
            '.legend-item',
            '.rank-row',
            '.rank-row--usa',
            '.chart-empty',
            '.grid line',
            '.series--usa .series-line',
        ]) {
            expect(charts).toContain(selector);
        }
        for (const selector of [
            '.card',
            '.kpi-card',
            '.controls',
            '.segmented',
            '.switch',
            '.chip',
            '.chip__remove',
            '.stats-table',
            '.table-scroll',
            '.status-panel',
            '.spinner',
            '.empty-state',
            '.chart-note',
            '.site-footer',
            '.hero__title',
        ]) {
            expect(`${layout}\n${components}`).toContain(selector);
        }
    });

    it('defines responsive rules for the KPI grid, controls and ranking rows', () => {
        expect(layout).toMatch(/\.kpi-grid\s*\{[^}]*repeat\(3/);
        expect(layout).toMatch(/@media \(max-width: 1024px\)[\s\S]*?\.kpi-grid\s*\{[^}]*repeat\(2/);
        expect(layout).toMatch(/@media \(max-width: 640px\)[\s\S]*?\.kpi-grid\s*\{[^}]*1fr/);
        expect(components).toMatch(/@media \(max-width: 900px\)[\s\S]*?\.controls/);
        expect(charts).toMatch(/@media \(max-width: 760px\)[\s\S]*?grid-template-areas/);
    });
});
