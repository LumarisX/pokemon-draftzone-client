import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DurationInputComponent } from './duration-input.component';

@Component({
  imports: [DurationInputComponent],
  template: `<pdz-duration-input label="Bank" [min]="60" [(value)]="value" />`,
})
class HostComponent {
  readonly value = signal(5400);
}

describe('DurationInputComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  function inputs(): HTMLInputElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('input'));
  }

  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('splits seconds into hours and minutes', () => {
    const [hours, minutes] = inputs();
    expect(hours.value).toBe('1');
    expect(minutes.value).toBe('30');
  });

  it('writes seconds back from either part', () => {
    const [hours, minutes] = inputs();
    type(hours, '12');
    expect(fixture.componentInstance.value()).toBe(12 * 3600 + 30 * 60);
    type(minutes, '5');
    expect(fixture.componentInstance.value()).toBe(12 * 3600 + 5 * 60);
  });

  it('holds the minimum', () => {
    const [hours, minutes] = inputs();
    type(hours, '0');
    type(minutes, '0');
    expect(fixture.componentInstance.value()).toBe(60);
  });

  it('labels each part for screen readers', () => {
    const [hours, minutes] = inputs();
    expect(hours.getAttribute('aria-label')).toBe('Bank hours');
    expect(minutes.getAttribute('aria-label')).toBe('Bank minutes');
  });
});
