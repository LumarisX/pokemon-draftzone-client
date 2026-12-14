import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { ApiError } from '@pdz/core/services/api-error';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { TournamentAccessComponent } from './tournament-access.component';

function apiError(status: number, code: string): ApiError {
  return new ApiError(
    new HttpErrorResponse({
      status,
      error: { error: { code, message: 'No' } },
    }),
  );
}

describe('TournamentAccessComponent', () => {
  function setup(claim: jest.Mock, token: string | null = 'abc') {
    TestBed.configureTestingModule({
      imports: [TournamentAccessComponent],
      providers: [
        provideRouter([]),
        { provide: LeagueZoneService, useValue: { claimTournamentAccess: claim } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: new Map([
                ['leagueSlug', 'spring'],
                ['tournamentSlug', 'cup'],
              ]),
              queryParamMap: new Map(token ? [['token', token]] : []),
            },
          },
        },
      ],
    });
    const navigate = jest
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    const fixture = TestBed.createComponent(TournamentAccessComponent);
    fixture.detectChanges();
    return { fixture, navigate };
  }

  it('claims access and opens the tournament', () => {
    const claim = jest
      .fn()
      .mockReturnValue(of({ leagueSlug: 'spring', tournamentSlug: 'cup' }));
    const { navigate } = setup(claim);
    expect(claim).toHaveBeenCalledWith('spring', 'cup', 'abc');
    expect(navigate).toHaveBeenCalledWith(
      ['/', 'leagues', 'spring', 'tournaments', 'cup'],
      { replaceUrl: true },
    );
  });

  it('shows the invalid-link state on TRN-037', () => {
    const claim = jest
      .fn()
      .mockReturnValue(throwError(() => apiError(404, 'TRN-037')));
    const { fixture, navigate } = setup(claim);
    fixture.detectChanges();
    const state = fixture.nativeElement.querySelector('pdz-empty-state');
    expect(navigate).not.toHaveBeenCalled();
    expect(state.getAttribute('data-kind')).toBe('no-access');
    expect(state.textContent).toContain("This invite link can't be used");
  });

  it('shows a retryable error for other failures', () => {
    const claim = jest
      .fn()
      .mockReturnValue(throwError(() => apiError(500, 'ERR-1')));
    const { fixture } = setup(claim);
    fixture.detectChanges();
    const state = fixture.nativeElement.querySelector('pdz-empty-state');
    expect(state.getAttribute('data-kind')).toBe('error');
  });

  it('treats a missing token as an invalid link', () => {
    const claim = jest.fn();
    const { fixture } = setup(claim, null);
    fixture.detectChanges();
    expect(claim).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector('pdz-empty-state').textContent,
    ).toContain("can't be used");
  });
});
