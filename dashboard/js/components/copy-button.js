


import { element } from '../ui/dom.js';
import { icon } from '../ui/icons.js';

export const COPY_DONE = 'Скопировано';
export const COPY_FAILED = 'Не удалось скопировать';
const RESET_MS = 2000;



function selectionCopy(text) {
   
  const focused = document.activeElement;
  const { scrollX, scrollY } = window;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.className = 'visually-hidden';
  document.body.append(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  focused?.focus?.({ preventScroll: true });
  window.scrollTo(scrollX, scrollY);
  if (!copied) throw new Error('copy rejected');
}

async function clipboardCopy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    selectionCopy(text);
  }
}



export function copyButton({
  label, text, className, iconName = null, iconClass = 'copy-button__icon', caption = null, captionClass = 'copy-button__caption',
  done = COPY_DONE, copy = clipboardCopy,
}) {
  const wrap = element('span', 'copy-button');
  const button = element('button', className);
  button.type = 'button';
  const status = element('span', 'visually-hidden');
  status.setAttribute('role', 'status');
  const captionNode = iconName && caption !== null ? element('span', captionClass, caption) : null;
  if (captionNode && !label.startsWith(caption)) throw new Error('copyButton: подпись — начало доступного имени (label-in-name)');
  const name = (value, shown = value) => {
    if (iconName) {
      if (!captionNode) button.title = value;
      button.setAttribute('aria-label', value);
      if (captionNode) captionNode.textContent = shown;
    } else button.textContent = value;
  };
  const mark = (name) => button.replaceChildren(icon(name, iconClass), ...(captionNode ? [captionNode] : []));
  if (iconName) mark(iconName);
  name(label, caption);

  let timer = null;
  const show = (value) => {
    name(value);
    if (iconName) mark(value === COPY_FAILED ? 'alert' : 'check');
    status.textContent = value;
    clearTimeout(timer);
    timer = setTimeout(() => {
      name(label, caption);
      if (iconName) mark(iconName);
      status.textContent = '';
    }, RESET_MS);
     
    timer?.unref?.();
  };
  button.addEventListener('click', async () => {
    try {
      await copy(text());
      show(done);
    } catch {
      show(COPY_FAILED);
    }
  });
  wrap.append(button, status);
  return wrap;
}
