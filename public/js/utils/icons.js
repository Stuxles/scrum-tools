/**
 * A line icon from public/icons.svg, in the colour of the text around it.
 * @param {string} name
 * @returns {SVGSVGElement}
 */
export function icon(name) {
  const box = document.createElement('div');
  box.innerHTML = `<svg class="icon" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`;
  return box.firstChild;
}
