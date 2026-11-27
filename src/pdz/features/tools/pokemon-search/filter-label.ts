import {
  FIELD_DEFINITIONS,
  isNegated,
  OPERATOR_MAP,
  SearchFilter,
} from './pokemon-search.types';

function fieldOf(filter: SearchFilter) {
  return FIELD_DEFINITIONS.find((entry) => entry.key === filter.field);
}

export function filterValueLabel(filter: SearchFilter): string {
  const type = fieldOf(filter)?.type;
  if (type === 'boolean') return filter.value ? 'Yes' : 'No';
  if (type === 'number') {
    return `${OPERATOR_MAP[filter.operator]?.symbol ?? filter.operator} ${filter.value ?? ''}`.trim();
  }
  return `${isNegated(filter.operator) ? 'not ' : ''}${filter.value ?? ''}`.trim();
}

export function filterLabel(filter: SearchFilter): string {
  const field = fieldOf(filter);
  const label = field?.label ?? filter.field;
  const value = filterValueLabel(filter);
  return field?.type === 'number' ? `${label} ${value}` : `${label}: ${value}`;
}
