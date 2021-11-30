/**
 * Full-page and inline state panels: loading, load error and empty states.
 * All text is written with `textContent` so dataset strings are never parsed
 * as HTML.
 */

/**
 * Create an element with optional class name and text content.
 *
 * @param {string} tag - Tag name.
 * @param {string} [className] - Class attribute.
 * @param {string} [text] - Text content.
 * @returns {HTMLElement} New element.
 */
function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/**
 * Create a decorative inline SVG icon (chart glyph) for empty states.
 *
 * @returns {SVGElement} Icon element marked `aria-hidden`.
 */
export function createEmptyIcon() {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('d', 'M4 19V5M4 19h16M7 15l3.5-4 3 2.5L17 9l2.5 2');
    svg.append(path);
    return svg;
}

/**
 * Build a reusable inline empty state block.
 *
 * @param {{ title?: string, message?: string, testId?: string, extraClass?: string }} [options] - Copy and attributes.
 * @returns {HTMLElement} Empty state element.
 */
export function createEmptyState(options = {}) {
    const {
        title = 'Nothing to show yet',
        message = 'Adjust the controls to display data.',
        testId = 'empty-state',
        extraClass = '',
    } = options;
    const wrapper = element(
        'div',
        `empty-state${extraClass ? ` ${extraClass}` : ''}`
    );
    wrapper.dataset.empty = testId;
    const icon = element('span', 'empty-state__icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.append(createEmptyIcon());
    const heading = element('p', 'empty-state__title', title);
    const text = element('p', 'empty-state__text', message);
    wrapper.append(icon, heading, text);
    return wrapper;
}

/**
 * Render the initial loading panel into the root element.
 *
 * @param {HTMLElement} root - Dashboard mount point.
 * @returns {HTMLElement} The rendered loading panel.
 */
export function renderLoadingState(root) {
    root.replaceChildren();
    const panel = element('div', 'status-panel status-panel--loading');
    panel.dataset.state = 'loading';
    panel.setAttribute('role', 'status');
    panel.setAttribute('aria-live', 'polite');
    panel.setAttribute('aria-busy', 'true');

    const spinner = element('span', 'spinner');
    spinner.setAttribute('aria-hidden', 'true');
    const title = element('p', 'status-panel__title', 'Loading COVID-19 data…');
    const text = element(
        'p',
        'status-panel__text',
        'Fetching the prepared Our World in Data snapshot and preparing the charts.'
    );
    panel.append(spinner, title, text);
    root.append(panel);
    return panel;
}
