import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TournamentNavComponent } from '@pdz/features/league-zone/tournaments/tournament-nav/tournament-nav.component';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideAuthStub } from '@pdz/core/testing/auth-stub';
import { ApiError } from '@pdz/core/services/api-error';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { of, throwError } from 'rxjs';
import { TournamentLayoutComponent } from './tournament-layout.component';

@Component({ selector: 'pdz-tournament-nav', template: '' })
class NavStubComponent {}

function setup(info$: unknown) {
  TestBed.configureTestingModule({
    imports: [TournamentLayoutComponent],
    providers: [
      provideRouter([]),
      provideAuthStub(),
      {
        provide: LeagueZoneService,
        useValue: {
          leagueSlug: signal('spring'),
          tournamentSlug: signal('cup'),
          getLeagueInfo: jest.fn().mockReturnValue(info$),
        },
      },
    ],
  });
  TestBed.overrideComponent(TournamentLayoutComponent, {
    remove: { imports: [TournamentNavComponent] },
    add: { imports: [NavStubComponent] },
  });
  const fixture = TestBed.createComponent(TournamentLayoutComponent);
  fixture.detectChanges();
  return fixture;
}

describe('TournamentLayoutComponent private tournaments', () => {
  it('renders one no-access state on TRN-036', () => {
    const error = new ApiError(
      new HttpErrorResponse({
        status: 403,
        error: {
          error: {
            code: 'TRN-036',
            message: 'Private',
            details: {
              tournamentName: 'Spring Cup',
              leagueName: 'Spring League',
              leagueSlug: 'spring',
            },
          },
        },
      }),
    );
    const fixture = setup(throwError(() => error));
    const el: HTMLElement = fixture.nativeElement;
    const states = el.querySelectorAll('pdz-empty-state');
    expect(states).toHaveLength(1);
    expect(states[0].getAttribute('data-kind')).toBe('no-access');
    expect(el.textContent).toContain('This tournament is private');
    expect(el.textContent).toContain('Spring Cup');
    expect(el.querySelector('router-outlet')).toBeNull();
    expect(
      el.querySelector('a[pdz-empty-state-actions]')?.getAttribute('href'),
    ).toBe('/leagues/spring');
  });

  it('shows the shell when the tournament loads', () => {
    const fixture = setup(of({}));
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('router-outlet')).not.toBeNull();
    expect(el.querySelector('pdz-empty-state')).toBeNull();
  });

  it('says the tournament is unavailable when it is missing or still in setup', () => {
    const error = new ApiError(
      new HttpErrorResponse({
        status: 404,
        error: { error: { code: 'TRN-006', message: 'Missing' } },
      }),
    );
    const el: HTMLElement = setup(throwError(() => error)).nativeElement;
    expect(el.textContent).toContain("This tournament isn't available");
    expect(el.querySelector('router-outlet')).toBeNull();
  });

  it('keeps the shell for other failures so pages show their own errors', () => {
    const error = new ApiError(
      new HttpErrorResponse({
        status: 500,
        error: { error: { code: 'SYS-001', message: 'Down' } },
      }),
    );
    const fixture = setup(throwError(() => error));
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('router-outlet'),
    ).not.toBeNull();
  });
});
