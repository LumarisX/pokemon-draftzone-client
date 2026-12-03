export const GRADE_LABELS = [
  'F',
  'D−',
  'D',
  'D+',
  'C−',
  'C',
  'C+',
  'B−',
  'B',
  'B+',
  'A−',
  'A',
  'A+',
  'S',
] as const;

export const MAX_GRADE = GRADE_LABELS.length - 1;

export const GRADE_LETTERS = ['S', 'A', 'B', 'C', 'D', 'F'] as const;

export type GradeLetter = (typeof GRADE_LETTERS)[number];

export type GradeModifier = -1 | 0 | 1;

const LETTER_BASE: Record<GradeLetter, number> = {
  S: 13,
  A: 11,
  B: 8,
  C: 5,
  D: 2,
  F: 0,
};

const HAS_MODIFIERS: Record<GradeLetter, boolean> = {
  S: false,
  A: true,
  B: true,
  C: true,
  D: true,
  F: false,
};

export function roundGrade(value: number): number {
  return Math.min(MAX_GRADE, Math.max(0, Math.round(value)));
}

export function gradeLabel(value: number | null | undefined): string {
  if (value === null || value === undefined) return '–';
  return GRADE_LABELS[roundGrade(value)];
}

export function gradeLetter(value: number): GradeLetter {
  const grade = roundGrade(value);
  return GRADE_LETTERS.find(
    (letter) =>
      Math.abs(grade - LETTER_BASE[letter]) <= (HAS_MODIFIERS[letter] ? 1 : 0),
  )!;
}

export function gradeModifier(value: number): GradeModifier {
  const grade = roundGrade(value);
  const letter = gradeLetter(grade);
  return HAS_MODIFIERS[letter]
    ? ((grade - LETTER_BASE[letter]) as GradeModifier)
    : 0;
}

export function gradeFrom(
  letter: GradeLetter,
  modifier: GradeModifier = 0,
): number {
  return LETTER_BASE[letter] + (HAS_MODIFIERS[letter] ? modifier : 0);
}

export function gradeColor(value: number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const diff = roundGrade(value) - MAX_GRADE / 2;
  const level = Math.min(Math.ceil(Math.abs(diff)), 7);
  return `var(--pdz-color-scale-${diff > 0 ? 'positive' : 'negative'}-${level})`;
}
