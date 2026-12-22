export type LockedSlots<T> = { slots: T[]; locked: number };

export function lockedFirst<T>(
  slots: readonly T[],
  isLocked: (slot: T) => boolean,
): T[] {
  return [
    ...slots.filter((slot) => isLocked(slot)),
    ...slots.filter((slot) => !isLocked(slot)),
  ];
}

export function toggleLock<T>(
  slots: readonly T[],
  locked: number,
  index: number,
): LockedSlots<T> {
  const next = [...slots];
  const [slot] = next.splice(index, 1);
  const locking = index >= locked;
  next.splice(locking ? locked : locked - 1, 0, slot);
  return { slots: next, locked: locking ? locked + 1 : locked - 1 };
}

export function moveAcrossLockLine<T extends object>(
  slots: readonly T[],
  locked: number,
  from: number,
  to: number,
  isPicked: (slot: T) => boolean,
): LockedSlots<T> {
  const rows: (T | null)[] = [
    ...slots.slice(0, locked),
    null,
    ...slots.slice(locked),
  ];
  rows.splice(to, 0, ...rows.splice(from, 1));
  const line = rows.indexOf(null);
  const isSlot = (row: T | null): row is T => row !== null;
  const above = rows.slice(0, line).filter(isSlot);
  const picked = above.filter(isPicked);
  return {
    slots: [
      ...picked,
      ...above.filter((slot) => !isPicked(slot)),
      ...rows.slice(line + 1).filter(isSlot),
    ],
    locked: picked.length,
  };
}
