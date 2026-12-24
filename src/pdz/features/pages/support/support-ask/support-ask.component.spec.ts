import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '@pdz/core/services/api.service';
import { SettingsService } from '@pdz/layout/top-navbar/settings.service';
import { of, throwError } from 'rxjs';
import { SupportAskComponent } from './support-ask.component';
import { askAgainAfter, askIsDue } from './support-ask.model';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-24T12:00:00Z');
const ago = (days: number, from = NOW) =>
  new Date(from - days * DAY).toISOString();

describe('askIsDue', () => {
  it('asks only after a season that ended recently', () => {
    expect(askIsDue(null, null, NOW)).toBe(false);
    expect(askIsDue(undefined, null, NOW)).toBe(false);
    expect(askIsDue('not a date', null, NOW)).toBe(false);
    expect(askIsDue(ago(1), null, NOW)).toBe(true);
    expect(askIsDue(ago(61), null, NOW)).toBe(false);
  });

  it('stays quiet until the snooze runs out', () => {
    expect(askIsDue(ago(1), askAgainAfter(10, NOW), NOW)).toBe(false);
    expect(askIsDue(ago(1), ago(1), NOW)).toBe(true);
  });
});

describe('SupportAskComponent', () => {
  let patch: jest.Mock;

  function setup() {
    TestBed.configureTestingModule({
      imports: [SupportAskComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: { patch } },
      ],
    });
    const fixture = TestBed.createComponent(SupportAskComponent);
    fixture.componentRef.setInput('completedAt', ago(1, Date.now()));
    fixture.componentRef.setInput('place', 'draft');
    fixture.detectChanges();
    return fixture;
  }

  function press(host: HTMLElement, label: string): void {
    const control = Array.from(host.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === label,
    );
    control!.click();
  }

  beforeEach(() => {
    localStorage.clear();
    patch = jest.fn().mockReturnValue(of({}));
  });

  it('hides everywhere for a month and saves to the account on Ask Me Later', () => {
    const fixture = setup();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.hidden).toBe(false);

    press(host, 'Ask Me Later');
    fixture.detectChanges();

    expect(host.hidden).toBe(true);
    expect(host.querySelector('pdz-card')).toBeNull();
    const saved = TestBed.inject(SettingsService).settings().supportAskAfter!;
    expect(Math.round((Date.parse(saved) - Date.now()) / DAY)).toBe(30);
    expect(patch).toHaveBeenCalledWith(
      'users/settings',
      expect.objectContaining({ supportAskAfter: saved }),
    );
  });

  it('stays hidden when the save fails', () => {
    patch.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = setup();

    press(fixture.nativeElement, 'Ask Me Later');
    fixture.detectChanges();

    expect(fixture.nativeElement.hidden).toBe(true);
  });
});
