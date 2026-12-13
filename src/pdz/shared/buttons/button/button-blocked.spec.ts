import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TooltipService } from '@pdz/shared/tooltip/tooltip.service';
import { ButtonComponent } from './button.component';

@Component({
  standalone: true,
  imports: [ButtonComponent],
  template: `
    <button pdz-button [disabledReason]="reason()" (click)="clicks = clicks + 1">
      Delete
    </button>
  `,
})
class HostComponent {
  readonly reason = signal<string | null>('Not after a pool starts drafting.');
  clicks = 0;
}

describe('pdz-button disabledReason', () => {
  let show: jest.Mock;

  function render() {
    show = jest.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: TooltipService, useValue: { show, hide: jest.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    )!;
    return { fixture, button };
  }

  it('stays focusable but reads as disabled', () => {
    const { button } = render();
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
  });

  it('swallows the click and shows the reason instead', () => {
    const { fixture, button } = render();
    button.click();
    expect(fixture.componentInstance.clicks).toBe(0);
    expect(show).toHaveBeenCalledWith(
      button,
      'Not after a pool starts drafting.',
      'above',
    );
  });

  it('acts normally once the reason clears', () => {
    const { fixture, button } = render();
    fixture.componentInstance.reason.set(null);
    fixture.detectChanges();
    button.click();
    expect(fixture.componentInstance.clicks).toBe(1);
    expect(button.hasAttribute('aria-disabled')).toBe(false);
    expect(show).not.toHaveBeenCalled();
  });
});
