export function compare(
  a: number | string,
  b: number | string,
  isAsc: boolean,
) {
  return (a < b ? -1 : 1) * (isAsc ? 1 : -1);
}

export function ensureString(value: any): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function ensureNumber(value: any): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

export const range = (start: number, end: number): number[] => {
  return [...Array(end - start).keys()].map((el) => el + start);
};
