import { selectionChip } from './focus-chip.js';
import { formatDayRange } from '../core/format.js';
import { normalizeDriver } from '../state/driver-pick.js';

const CUT_NAMES = { trigger: 'Триггер', product: 'Продукт', category: 'Категория', app_version: 'Версия' };

 
export function driverChip(context) {
  const driver = normalizeDriver(context.state.driver);
  if (!driver) return null;
  const name = driver.cut === 'app_version' ? driver.key : context.label(driver.cut, driver.key);
  const range = driver.from ? ` · ${formatDayRange(driver.from, driver.to)}` : '';
  const chip = selectionChip({
    caption: CUT_NAMES[driver.cut],
    value: `${name}${range}`,
    action: 'driver-clear',
    label: `Снять выбор в ключевых срезах: ${CUT_NAMES[driver.cut].toLowerCase()} ${name}${range}`,
    title: 'Снять выбор',
     
    onClear: (chip) => {
      const card = chip.closest?.('.card') ?? null;
      context.setState({ ...context.state, driver: null });
      card?.querySelector('.segmented__tab[aria-selected="true"]')?.focus();
    },
  });
  chip.dataset.overflowLead = `${name}${range}`;
  return chip;
}
