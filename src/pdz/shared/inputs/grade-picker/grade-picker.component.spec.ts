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
      (element: HTMLButtonElement) => element.textContent?.trim() === label,
    ) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
  }

  const value = () => fixture.componentInstance.value();

  it('grades an ungraded team with the letter pressed', () => {
    render(null);
    press('B');
    expect(value()).toBe(3);
  });

  it('moves the grade to another letter', () => {
    render(4);
    press('C');
    expect(value()).toBe(2);
  });

  it('offers only the six letters', () => {
    render(null);
    const labels = [...fixture.nativeElement.querySelectorAll('button')].map(
      (button: HTMLButtonElement) => button.textContent?.trim(),
    );
    expect(labels).toEqual(['S', 'A', 'B', 'C', 'D', 'F']);
  });

  it('marks the current letter pressed', () => {
    render(5);
    const pressed = fixture.nativeElement.querySelector('[aria-pressed="true"]');
    expect(pressed.textContent.trim()).toBe('S');
  });
});
