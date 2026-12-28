export interface KoChange {
  readonly total: number;
  readonly ko: string;
}

const tierOf = (ko: string) => ko.replace(/^\d+%/, '%');

export function koChanges(
  totals: readonly number[],
  koAt: (total: number) => string | null,
): KoChange[] {
  const known = new Map<number, string>();
  const ko = (index: number) => {
    let label = known.get(index);
    if (label === undefined) {
      label = koAt(totals[index]!) ?? '';
      known.set(index, label);
    }
    return label;
  };
  const between = (low: number, high: number): KoChange[] => {
    if (low >= high || tierOf(ko(low)) === tierOf(ko(high))) return [];
    if (high - low === 1) return [{ total: totals[high]!, ko: ko(high) }];
    const middle = Math.floor((low + high) / 2);
    return [...between(low, middle), ...between(middle, high)];
  };
  return between(0, totals.length - 1);
}
