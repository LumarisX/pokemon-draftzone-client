import {
  GRADE_LETTERS,
  gradeColor,
  gradeFrom,
  gradeLabel,
  gradeLetter,
  gradeModifier,
  MAX_GRADE,
} from './grade';

describe('grade helpers', () => {
  it('labels the scale from F to S', () => {
    expect(gradeLabel(0)).toBe('F');
    expect(gradeLabel(8)).toBe('B');
    expect(gradeLabel(10)).toBe('A−');
    expect(gradeLabel(MAX_GRADE)).toBe('S');
    expect(gradeLabel(null)).toBe('–');
  });

  it('rounds an average to the nearest grade', () => {
    expect(gradeLabel(8.4)).toBe('B');
    expect(gradeLabel(8.6)).toBe('B+');
  });

  it('round-trips every grade through its letter and modifier', () => {
    for (let grade = 0; grade <= MAX_GRADE; grade++)
      expect(gradeFrom(gradeLetter(grade), gradeModifier(grade))).toBe(grade);
  });

  it('ignores a modifier on S and F', () => {
    expect(gradeFrom('S', 1)).toBe(13);
    expect(gradeFrom('F', -1)).toBe(0);
    expect(GRADE_LETTERS).toEqual(['S', 'A', 'B', 'C', 'D', 'F']);
  });

  it('colors above the middle positive and below it negative', () => {
    expect(gradeColor(13)).toBe('var(--pdz-color-scale-positive-7)');
    expect(gradeColor(7)).toBe('var(--pdz-color-scale-positive-1)');
    expect(gradeColor(6)).toBe('var(--pdz-color-scale-negative-1)');
    expect(gradeColor(0)).toBe('var(--pdz-color-scale-negative-7)');
    expect(gradeColor(undefined)).toBeNull();
  });
});
