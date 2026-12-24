import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { of, throwError } from 'rxjs';
import { AdminHealthComponent } from './admin-health.component';
import {
  duration,
  localHours,
  pageLabel,
  perThousand,
} from './admin-telemetry.model';
import {
  AdminTelemetryService,
  HealthReport,
  UsageReport,
} from './admin-telemetry.service';
import { AdminUsageComponent } from './admin-usage.component';

const health: HealthReport = {
  generatedAt: '2026-12-24T12:00:00.000Z',
  days: 7,
  serverVersion: 'dev',
  requests: 1200,
  problems: [
    {
      key: 'abc',
      source: 'browser',
      type: 'TypeError',
      message: 'boom',
      where: 'planner',
      stack: ['chunk-A.js:1:2'],
      browsers: [{ label: 'Safari on iOS', count: 3 }],
      count: 3,
      firstVersion: '202612240900-aaaaaaa',
      lastVersion: '202612241000-bbbbbbb',
      firstSeen: '2026-12-24T09:00:00.000Z',
      lastSeen: '2026-12-24T11:00:00.000Z',
      fixed: false,
    },
  ],
  versions: [
    {
      version: '202612241000-bbbbbbb',
      since: '2026-12-24T00:00:00.000Z',
      loads: 2000,
      crashes: 3,
    },
  ],
  endpoints: [
    { name: 'GET /leagues', calls: 10, typicalMs: 120, slowMs: 2400 },
  ],
  pages: [],
  refusals: [{ code: 'LR-001', message: 'League not found', count: 4 }],
  hours: Array.from({ length: 24 }, () => 1),
  unreachable: 0,
  stale: 0,
};

const usage: UsageReport = {
  generatedAt: '2026-12-24T12:00:00.000Z',
  days: 30,
  countingSince: '2026-12-20T00:00:00.000Z',
  loads: { name: 'all', count: 10, previous: 5, phone: 6, signedIn: 4 },
  daily: [{ date: '2026-12-24T00:00:00.000Z', count: 10 }],
  versions: [
    { version: '202612241000-bbbbbbb', date: '2026-12-24T00:00:00.000Z' },
  ],
  pages: [
    { name: 'planner', count: 150, previous: 100, phone: 75, signedIn: 30 },
  ],
  sources: [{ name: 'discord', count: 4, previous: 0 }],
  actions: [{ name: 'support-clicked', count: 2, previous: 1 }],
  redirects: [],
  notFound: [],
};

describe('admin telemetry pages', () => {
  const service = {
    health: jest.fn(() => of(health)),
    usage: jest.fn(() => of(usage)),
    setFixed: jest.fn(() => of({ fixed: true })),
  };
  const toast = { success: jest.fn(), error: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AdminTelemetryService, useValue: service },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  it('opens a problem and moves it to Fixed', () => {
    const fixture = TestBed.createComponent(AdminHealthComponent);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    host.querySelector<HTMLButtonElement>('.problem__row')!.click();
    fixture.detectChanges();
    expect(host.querySelector('.problem__stack')?.textContent).toContain(
      'chunk-A.js:1:2',
    );

    const fix = Array.from(host.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Mark Fixed'),
    )!;
    fix.click();
    fixture.detectChanges();
    expect(service.setFixed).toHaveBeenCalledWith('abc', true);
    expect(host.textContent).toContain('No open problems.');
  });

  it('says when the report did not load', () => {
    service.health.mockReturnValueOnce(throwError(() => new Error('x')));
    const fixture = TestBed.createComponent(AdminHealthComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Could not load the health report.',
    );
  });

  it('shows usage with readable names', () => {
    const fixture = TestBed.createComponent(AdminUsageComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Planner');
    expect(text).toContain('Support card clicked');
    expect(text).toContain('Discord');
  });
});

describe('admin telemetry model', () => {
  it('names pages', () => {
    const prefix = 'leagues/:leagueSlug/tournaments/:tournamentSlug';
    expect(pageLabel('/')).toBe('Homepage');
    expect(pageLabel(prefix)).toBe('Tournament');
    expect(pageLabel(`${prefix}/teams`)).toBe('Tournament / Teams');
    expect(pageLabel(`${prefix}/teams/:teamSlug`)).toBe(
      'Tournament / Teams (one)',
    );
    expect(pageLabel('leagues/:leagueSlug')).toBe('Leagues (one)');
  });

  it('formats times and rates', () => {
    expect(duration(null)).toBe('—');
    expect(duration(950)).toBe('950 ms');
    expect(duration(2400)).toBe('2.4 s');
    expect(perThousand(3, 2000)).toBe('1.5');
    expect(perThousand(3, 0)).toBe('—');
  });

  it('moves UTC hours to the reader', () => {
    const hours = Array.from({ length: 24 }, (_, hour) => hour);
    expect(localHours(hours, 480)[0]).toEqual({ hour: '12 AM', count: 8 });
    expect(localHours(hours, -60)[0]).toEqual({ hour: '12 AM', count: 23 });
  });
});
