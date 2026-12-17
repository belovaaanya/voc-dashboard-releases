


 
export function expandFirings({ dates, items }) {
  return items.flatMap(({ counts, ...item }) => counts.flatMap((count, index) => (count ? [{ ...item, date: dates[index], os: null, count }] : [])));
}
