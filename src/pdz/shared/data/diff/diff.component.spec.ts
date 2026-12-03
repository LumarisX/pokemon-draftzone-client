import { TestBed } from '@angular/core/testing';
import { DiffComponent, signedNumber } from './diff.component';

describe('signedNumber', () => {
  it('signs positives, uses a real minus and leaves zero bare', () => {
    expect(signedNumber(4)).toBe('+4');
    expect(signedNumber(-3)).toBe('−3');
    expect(signedNumber(0)).toBe('0');
  });
});

describe('DiffComponent', () => {
  function render(value: number) {
    const fixture = TestBed.createComponent(DiffComponent);
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('pdz-result-box') as HTMLElement;
  }

  it('colors the square by sign', () => {
    expect(render(2).getAttribute('data-result')).toBe('win');
    expect(render(-2).getAttribute('data-result')).toBe('loss');
    expect(render(0).getAttribute('data-result')).toBe('draw');
  });

  it('shows the signed value', () => {
    expect(render(-5).textContent?.trim()).toBe('−5');
  });
});
