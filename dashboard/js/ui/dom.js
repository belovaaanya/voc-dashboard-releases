 

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

 
export function appendAll(parent, ...nodes) {
  for (const node of nodes) {
    if (node) parent.append(node);
  }
  return parent;
}

 
function titleShown(node, title, spoken) {
  const shown = element('span');
  shown.title = title;
  shown.setAttribute('aria-hidden', 'true');
  shown.append(...node.childNodes);
  node.append(shown, element('span', 'visually-hidden', spoken(shown.textContent)));
  return node;
}

 
export function withFullLabel(node, full) {
  if (!full || node.textContent.includes(full)) return node;
  return titleShown(node, full, (shown) => `${shown} — ${full}`);
}

 
export function overflowTitle(node, text = node.textContent) {
  node.title = text;
  node.dataset.overflowTitle = '';
  return node;
}

 
export function withOverflowTitle(node) {
  titleShown(node, node.textContent, (shown) => shown);
  overflowTitle(node.childNodes[0]);
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgNode(tag, className, attributes = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  if (className) node.setAttribute('class', className);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}
