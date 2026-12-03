import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  model,
} from '@angular/core';
import {
  GRADE_LETTERS,
  GradeLetter,
  gradeColor,
  gradeFrom,
  gradeLetter,
} from '@pdz/shared/data/grade/grade';

@Component({
  selector: 'pdz-grade-picker',
  templateUrl: './grade-picker.component.html',
  styleUrl: './grade-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pdz-grade-picker' },
})
export class GradePickerComponent {
  readonly value = model<number | null>(null);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly ariaLabel = input('Grade', { alias: 'aria-label' });

  protected readonly letters = GRADE_LETTERS;

  protected readonly letter = computed(() => {
    const value = this.value();
    return value === null ? null : gradeLetter(value);
  });

  protected fill(letter: GradeLetter): string | null {
    return gradeColor(gradeFrom(letter));
  }

  protected pick(letter: GradeLetter): void {
    if (this.letter() === letter) return;
    this.value.set(gradeFrom(letter));
  }
}
