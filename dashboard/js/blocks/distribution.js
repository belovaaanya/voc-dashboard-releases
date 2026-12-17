import { EMPTY } from '../shell/block.js';
import { distributionForDisplay } from '../core/distribution.js';
import { element } from '../ui/dom.js';
import { formatCount, formatRatings, formatShare, plural } from '../core/format.js';
import { withStars } from '../ui/icons.js';



function ratingLabel(mark, count, share) {
  return `${mark} ${plural(mark, ['звезда', 'звезды', 'звёзд'])}: ${formatRatings(count)}, ${formatShare(share)}`;
}

const appendStars = (node, text) => {
  node.append(...withStars(text));
  return node;
};

function distributionRow({ mark, count, share }) {
  const row = element('div', `distribution-row hover-row distribution-row--${mark}`);
  const label = ratingLabel(mark, count, share);
  row.setAttribute('tabindex', '0');
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', label);

  const track = element('span', 'distribution-row__track');
  const fill = element('span', 'distribution-row__fill');
  fill.style.setProperty('--distribution-share', `${share}%`);
  track.append(fill);

   
  row.append(appendStars(element('span', 'distribution-row__mark'), `${mark}★`), track,
    element('span', 'distribution-row__percent', formatShare(share)),
    element('span', 'distribution-row__share', formatCount(count)));
  return row;
}



export function renderDistribution(block, context) {
  if (block.element) block.element.hidden = !context.analyst;
   
  if (!context.analyst) {
    block.setState(EMPTY);
    return;
  }
  block.setHead();
  if (context.slice.length === 0) {
    block.setState(EMPTY);
    return;
  }

   
  block.setHead({ note: formatCount(context.slice.length) });
  const chart = element('div', 'distribution');
  for (const bucket of distributionForDisplay(context.slice).reverse()) chart.append(distributionRow(bucket));
  block.setContent(chart);
}
