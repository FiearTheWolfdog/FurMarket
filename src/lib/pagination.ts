export type PageItem = number | "gap";

// Which page numbers to show: always the first and last, the current page and its neighbours,
// and a gap marker where pages are skipped. A gap that would hide only one page shows that page
// instead, because "..." standing in for a single number saves nothing.
export function pageItems(current: number, total: number, siblings = 1): PageItem[] {
  if (total < 1) return [];
  const page = Math.min(Math.max(Math.trunc(current) || 1, 1), total);

  const wanted = new Set<number>([1, total]);
  for (let offset = -siblings; offset <= siblings; offset++) {
    const candidate = page + offset;
    if (candidate >= 1 && candidate <= total) wanted.add(candidate);
  }

  const sorted = [...wanted].sort((a, b) => a - b);
  const items: PageItem[] = [];
  let previous = 0;
  for (const number of sorted) {
    const skipped = number - previous - 1;
    if (skipped === 1) items.push(previous + 1);
    else if (skipped > 1) items.push("gap");
    items.push(number);
    previous = number;
  }
  return items;
}
