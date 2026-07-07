/**
 * Minimal DOM helpers.
 *
 * A couple of tiny factories so component code reads declaratively without a
 * framework or template engine. Attribute handling covers the handful of cases
 * this app needs (classes, data-*, events, text) and nothing more.
 *
 * @module lib/dom
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Apply a props object to an element.
 *
 * @param {Element} node
 * @param {Record<string, any>} props
 */
function applyProps(node, props) {
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) {
      continue;
    }
    if (key === 'class') {
      node.setAttribute('class', Array.isArray(value) ? value.filter(Boolean).join(' ') : value);
    } else if (key === 'dataset') {
      for (const [dk, dv] of Object.entries(value)) {
        /** @type {HTMLElement} */ (node).dataset[dk] = String(dv);
      }
    } else if (key === 'text') {
      node.textContent = String(value);
    } else if (key === 'html') {
      node.innerHTML = String(value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(value));
    }
  }
}

/**
 * Create an HTML element.
 *
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {Array<Node | string>} [children]
 * @returns {HTMLElement}
 */
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  applyProps(node, props);
  for (const child of children) {
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

/**
 * Create an SVG element (needs the SVG namespace).
 *
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {Array<Node>} [children]
 * @returns {SVGElement}
 */
export function svg(tag, props = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    node.setAttribute(key, String(value));
  }
  for (const child of children) {
    node.append(child);
  }
  return node;
}

/**
 * Remove all children of a node.
 * @param {Node} node
 */
export function clear(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}
