import { toID } from '@pdz/sets';
import type { PickerGroup } from '@pdz/shared/widgets/set-editor/set-picker.component';
import type { LearnsetMove, TeambuilderItem } from './teambuilder.models';

export function itemGroups(
  items: readonly Pick<
    TeambuilderItem,
    'id' | 'name' | 'desc' | 'pngId'
  >[] = [],
): PickerGroup[] {
  return [
    {
      label: null,
      options: items.map(({ id, name, desc, pngId }) => ({
        id,
        name,
        description: desc,
        iconUrl: pngId || undefined,
      })),
    },
  ];
}

export function abilityGroups(names: readonly string[] = []): PickerGroup[] {
  return [
    {
      label: null,
      options: names.map((name) => ({ id: toID(name), name })),
    },
  ];
}

export function moveGroups(moves: readonly LearnsetMove[] = []): PickerGroup[] {
  return [
    {
      label: null,
      options: [...moves]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ id, name, type, category, basePower }) => ({
          id,
          name,
          type,
          icon: category.toLowerCase(),
          note: basePower ? `${basePower}` : '',
        })),
    },
  ];
}
