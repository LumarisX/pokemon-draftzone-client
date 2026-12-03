export const GRADE_LABELS = ['F', 'D', 'C', 'B', 'A', 'S'] as const;

export const MAX_GRADE = GRADE_LABELS.length - 1;

export const GRADE_LETTERS: readonly GradeLetter[] = [...GRADE_LABELS].reverse();

export type GradeLetter = (typeof GRADE_LABELS)[number];

const COLOR_LEVELS = 7;

export function roundGrade(value: number): number {
  return Math.min(MAX_GRADE, Math.max(0, Math.round(value)));
}

export function gradeLabel(value: number | null | undefined): string {
  if (value === null || value === undefined) return '–';
  return GRADE_LABELS[roundGrade(value)];
}

export function gradeLetter(value: number): GradeLetter {
  return GRADE_LABELS[roundGrade(value)];
}

export function gradeFrom(letter: GradeLetter): number {
  return GRADE_LABELS.indexOf(letter);
}

export function gradeColor(value: number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const diff = roundGrade(value) - MAX_GRADE / 2;
  const level = Math.ceil((Math.abs(diff) / (MAX_GRADE / 2)) * COLOR_LEVELS);
  return `var(--pdz-color-scale-${diff > 0 ? 'positive' : 'negative'}-${level})`;
}
