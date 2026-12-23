import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '@pdz/core/services/auth0.service';
import { provideAuthStub } from '@pdz/core/testing/auth-stub';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { NEVER, of } from 'rxjs';
import { PowerRankingsComponent } from './power-rankings.component';
import { PowerRankings, RankingTeam } from './power-rankings.model';
import { PowerRankingsService } from './power-rankings.service';
import { RankingBoardComponent } from './ranking-board/ranking-board.component';
import { RankingTeamPanelComponent } from './ranking-team-panel/ranking-team-panel.component';

function team(id: string, name: string): RankingTeam {
  return {
    id,
    slug: `${id}-slug`,
    name,
    logo: null,
    coach: null,
    pool: 'p1',
    own: false,
    roster: [{ id: 'pikachu', name: 'Pikachu' }],
  };
}

function rankings(lockedAt: string | null = null): PowerRankings {
  return {
    pools: [{ id: 'p1', slug: 'a', name: 'Pool A', open: true }],
    teams: [team('t1', 'Lowly Larvitars'), team('t2', 'Mighty Mews')],
    crowd: [
      { team: 't1', ballots: 5, mean: 1, median: 1, distribution: [], factors: {}, rank: 2 },
      { team: 't2', ballots: 5, mean: 4, median: 4, distribution: [], factors: {}, rank: 1 },
    ],
    lockedAt,
    ballot: null,
  };
}

describe('PowerRankingsComponent', () => {
  let harness: RouterTestingHarness;
  let service: { load: jest.Mock; analysis: jest.Mock; saveBallot: jest.Mock };

  async function create(signedIn: boolean, lockedAt: string | null = null) {
    service = {
      load: jest.fn(() => of(rankings(lockedAt))),
      analysis: jest.fn(() => NEVER),
      saveBallot: jest.fn(() => of(rankings(lockedAt))),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'rankings', component: PowerRankingsComponent }]),
        signedIn
          ? {
              provide: AuthService,
              useValue: { isAuthenticated$: of(true), user$: of(null), login: jest.fn() },
            }
          : provideAuthStub(),
        { provide: PowerRankingsService, useValue: service },
        {
          provide: LeagueZoneService,
          useValue: { leagueSlug: () => 'pdbl', getLeagueInfo: () => of(null) },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/rankings', PowerRankingsComponent);
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  const element = () => harness.routeNativeElement as HTMLElement;
  const url = () => TestBed.inject(Router).url;

  it('shows signed-out visitors the crowd ranking in rank order', async () => {
    await create(false);
    const rows = element().querySelectorAll('tbody tr');
    expect([...rows].map((row) => row.textContent)).toEqual([
      expect.stringContaining('Mighty Mews'),
      expect.stringContaining('Lowly Larvitars'),
    ]);
    expect(element().textContent).toContain('Sign In to Grade');
    expect(harness.fixture.debugElement.query(By.directive(RankingBoardComponent))).toBeNull();
  });

  it('opens a crowd row as a team page with the crowd numbers', async () => {
    await create(false);
    (element().querySelector('tbody tr') as HTMLElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(url()).toBe('/rankings?team=t2-slug');
    expect(service.analysis).toHaveBeenCalledWith('t2');
    expect(element().querySelector('.team')?.textContent).toContain('Crowd');
    expect(element().querySelector('pdz-grade-picker')).toBeNull();
  });

  it('starts a grader on their first ungraded team without the crowd', async () => {
    await create(true);
    expect(url()).toBe('/rankings?team=t1-slug');
    const page = element().querySelector('.team')!;
    expect(page.querySelector('pdz-grade-picker')).not.toBeNull();
    expect(page.textContent).not.toContain('Crowd');
  });

  const settleSave = () => new Promise((resolve) => setTimeout(resolve, 900));

  it('saves a grade and stays on the team', async () => {
    await create(true);
    const letter = [...element().querySelectorAll('.picker__letter')].find(
      (button) => button.textContent?.trim() === 'A',
    ) as HTMLButtonElement;
    letter.click();
    harness.detectChanges();
    await settleSave();

    expect(service.saveBallot).toHaveBeenCalledWith([{ team: 't1', grade: 4, order: 0 }]);
    expect(url()).toBe('/rankings?team=t1-slug');
  });

  it('clears a grade from beside the Grade heading', async () => {
    await create(true);
    const heading = () => element().querySelector('.grader__heading-row')!;
    expect(heading().querySelector('button')).toBeNull();

    ([...element().querySelectorAll('.picker__letter')].find(
      (button) => button.textContent?.trim() === 'B',
    ) as HTMLButtonElement).click();
    harness.detectChanges();
    (heading().querySelector('button') as HTMLButtonElement).click();
    harness.detectChanges();
    await settleSave();

    expect(service.saveBallot).toHaveBeenLastCalledWith([]);
    expect(heading().querySelector('button')).toBeNull();
  });

  it('saves factors on a team before it has a grade', async () => {
    await create(true);
    const panel = harness.fixture.debugElement.query(By.directive(RankingTeamPanelComponent));
    expect(panel.nativeElement.querySelector('textarea')).not.toBeNull();
    panel.componentInstance.factorsChange.emit({ speed: 4 });
    await settleSave();

    expect(service.saveBallot).toHaveBeenCalledWith([
      { team: 't1', grade: null, order: 0, factors: { speed: 4 } },
    ]);
  });

  it('saves teams placed on the tier list', async () => {
    await create(true);
    const board = harness.fixture.debugElement.query(By.directive(RankingBoardComponent));
    board.componentInstance.placed.emit({ team: 't2', letter: 'A', before: null });
    board.componentInstance.placed.emit({ team: 't1', letter: 'D', before: null });
    await settleSave();

    expect(service.saveBallot).toHaveBeenCalledTimes(1);
    expect(service.saveBallot).toHaveBeenCalledWith([
      { team: 't2', grade: 4, order: 0 },
      { team: 't1', grade: 1, order: 1 },
    ]);
  });

  it('opens on the crowd and takes no grades once locked', async () => {
    await create(true, '2026-11-01T12:00:00.000Z');
    expect(element().querySelector('pdz-icon[name="lock"]')).not.toBeNull();
    expect(element().querySelector('pdz-page-header')?.hasAttribute('title')).toBe(false);
    expect(element().querySelectorAll('tbody tr')).toHaveLength(2);

    await TestBed.inject(Router).navigateByUrl('/rankings?team=t1-slug');
    const page = harness.routeDebugElement!.componentInstance as {
      setView(view: 'mine' | 'crowd'): void;
    };
    page.setView('mine');
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();

    const letters = [...element().querySelectorAll<HTMLButtonElement>('.picker__letter')];
    expect(letters.length).toBeGreaterThan(0);
    expect(letters.every((button) => button.disabled)).toBe(true);
    const board = harness.fixture.debugElement.query(By.directive(RankingBoardComponent));
    board.componentInstance.placed.emit({ team: 't2', letter: 'A', before: null });
    await settleSave();

    expect(service.saveBallot).not.toHaveBeenCalled();
  });
});
