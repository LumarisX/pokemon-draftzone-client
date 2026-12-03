import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradePickerComponent } from './grade-picker.component';

describe('GradePickerComponent', () => {
  let fixture: ComponentFixture<GradePickerComponent>;

  function render(value: number | null) {
    fixture = TestBed.createComponent(GradePickerComponent);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
  }

  function press(label: string) {
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) =>
        element.getAttribute('aria-label') === label ||
        element.textContent?.trim() === label,
    ) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
  }

  const value = () => fixture.componentInstance.value();

  it('grades an ungraded team with the letter pressed', () => {
    render(null);
    press('B');
    expect(value()).toBe(8);
  });

  it('keeps the plus or minus when the letter changes', () => {
    render(12);
    press('C');
    expect(value()).toBe(6);
  });

  it('toggles a modifier on and off', () => {
    render(8);
    press('Minus');
    expect(value()).toBe(7);
    press('Minus');
    expect(value()).toBe(8);
  });

  it('disables plus and minus on S, F and ungraded', () => {
    render(13);
    const modifiers = fixture.nativeElement.querySelectorAll('.picker__modifier');
    expect([...modifiers].every((button: HTMLButtonElement) => button.disabled)).toBe(true);
  });

  it('clears the grade', () => {
    render(5);
    press('Clear');
    expect(value()).toBeNull();
  });
});
