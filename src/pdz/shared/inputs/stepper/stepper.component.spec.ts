import { TestBed } from '@angular/core/testing';
import { StepperComponent } from './stepper.component';

describe('StepperComponent', () => {
  it('steps by one and stops at its limits', () => {
    const fixture = TestBed.createComponent(StepperComponent);
    fixture.componentRef.setInput('value', 1);
    fixture.componentRef.setInput('label', 'rerolls');
    fixture.componentRef.setInput('max', 2);
    fixture.detectChanges();
    const [fewer, more]: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    );
    const press = (button: HTMLButtonElement) => {
      button.click();
      fixture.detectChanges();
      return fixture.componentInstance.value();
    };

    expect(press(more)).toBe(2);
    expect(more.disabled).toBe(true);
    expect(press(fewer)).toBe(1);
    expect(press(fewer)).toBe(0);
    expect(fewer.disabled).toBe(true);
  });
});
