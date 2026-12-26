import { DestroyRef, inject, Signal, signal } from '@angular/core';

export const BELOW_SMALL = '(max-width: 575.98px)';
export const BELOW_LARGE = '(max-width: 1023.98px)';

export function injectMediaQuery(query: string): Signal<boolean> {
  const list = window.matchMedia?.(query);
  const matches = signal(list?.matches ?? false);
  const update = (event: MediaQueryListEvent) => matches.set(event.matches);
  list?.addEventListener('change', update);
  inject(DestroyRef).onDestroy(() =>
    list?.removeEventListener('change', update),
  );
  return matches.asReadonly();
}
