


import { element } from '../ui/dom.js';
import { icon } from '../ui/icons.js';

export const THEME_KEY = 'voc.theme';
export const LIGHT = 'light';
export const DARK = 'dark';

const root = () => globalThis.document?.documentElement ?? null;

export function currentTheme() {
  return root()?.dataset?.theme === LIGHT ? LIGHT : DARK;
}

export function applyTheme(theme) {
  const html = root();
  if (html?.dataset) {
    if (theme === LIGHT) html.dataset.theme = LIGHT;
    else delete html.dataset.theme;
  }
  try {
    if (theme === LIGHT) globalThis.localStorage?.setItem(THEME_KEY, LIGHT);
    else globalThis.localStorage?.removeItem(THEME_KEY);
  } catch {
     
  }
}

const OPTIONS = [
  { theme: LIGHT, name: 'sun', label: 'Светлая тема' },
  { theme: DARK, name: 'moon', label: 'Тёмная тема' },
];

 
export function themeToggle() {
  const group = element('div', 'theme-toggle');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Тема');
  const buttons = OPTIONS.map(({ theme, name, label }) => {
    const button = element('button', 'theme-toggle__option');
    button.type = 'button';
    button.dataset.action = 'theme';
    button.dataset.theme = theme;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.append(icon(name, 'theme-toggle__icon'));
    return button;
  });
  const sync = () => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.theme === currentTheme()));
  };
  for (const button of buttons) {
    button.addEventListener('click', () => {
      applyTheme(button.dataset.theme);
      sync();
    });
  }
  sync();
  group.append(...buttons);
  return group;
}
