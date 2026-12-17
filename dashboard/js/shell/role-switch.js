


import { element } from '../ui/dom.js';
import { roleAvatar } from '../components/role-avatar.js';
import { hoverTooltip } from '../components/hover-tooltip.js';
import { ROLE_PAGES } from '../state/url-state.js';
import { pageLink } from './page-link.js';

export function roleSwitch(current, onNavigate) {
  const nav = element('nav', 'role-switch');
  nav.setAttribute('aria-label', 'Другие роли');
  for (const [page, role] of Object.entries(ROLE_PAGES).filter(([page]) => page !== current)) {
    const link = pageLink(page, 'role-switch__item', { onNavigate, current });
    link.dataset.action = `role-switch-${page}`;
    link.setAttribute('aria-label', role);
    link.append(roleAvatar(role, 'role-switch__avatar'));
    hoverTooltip(link, [role]);
     
    link.removeAttribute('aria-description');
    nav.append(link);
  }
  return nav;
}
