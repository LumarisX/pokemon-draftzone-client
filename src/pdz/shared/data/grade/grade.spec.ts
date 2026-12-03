import {
  GRADE_LETTERS,
  gradeColor,
  gradeFrom,
  gradeLabel,
  gradeLetter,
  MAX_GRADE,
} from './grade';

describe('grade helpers', () => {
  it('labels the scale from F to S', () => {
    expect(gradeLabel(0)).toBe('F');
    expect(gradeLabel(3)).toBe('B');
    expect(gradeLabel(MAX_GRADE)).toBe('S');
    expect(gradeLabel(null)).toBe('–');
    expect(GRADE_LETTERS).toEqual(['S', 'A', 'B', 'C', 'D', 'F']);
  });

  it('rounds an average to the nearest grade', () => {
    expect(gradeLabel(3.4)).toBe('B');
    expect(gradeLabel(3.6)).toBe('A');
  });

  it('round-trips every grade through its letter', () => {
    for (let grade = 0; grade <= MAX_GRADE; grade++)
      expect(gradeFrom(gradeLetter(grade))).toBe(grade);
  });

  it('colors above the middle positive and below it negative', () => {
    expect(gradeColor(5)).toBe('var(--pdz-color-scale-positive-7)');
    expect(gradeColor(3)).toBe('var(--pdz-color-scale-positive-2)');
    expect(gradeColor(2)).toBe('var(--pdz-color-scale-negative-2)');
    expect(gradeColor(0)).toBe('var(--pdz-color-scale-negative-7)');
    expect(gradeColor(undefined)).toBeNull();
  });
});
