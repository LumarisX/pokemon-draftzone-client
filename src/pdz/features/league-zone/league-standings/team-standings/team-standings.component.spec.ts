import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { League } from '@pdz/features/league-zone/league.interface';
import { TeamStandingsComponent } from './team-standings.component';

function team(
  id: string,
  results: League.StandingResult[],
  direction?: number,
): League.TeamStandingData {
  return {
    id,
    name: `Team ${id}`,
    teamSlug: id,
    coach: `Coach ${id}`,
    results,
    streak: 0,
    direction,
    wins: 0,
    losses: 0,
    gameDiff: 0,
    pokemonDiff: 0,
  };
}

describe('TeamStandingsComponent', () => {
  let fixture: ComponentFixture<TeamStandingsComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeamStandingsComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(TeamStandingsComponent);
    fixture.componentRef.setInput('standingData', {
      diffMode: 'game',
      teams: [
        team(
          'a',
          [
            {
              outcome: 'w',
              score: 2,
              for: 2,
              against: 0,
              matchupSlug: 'm1',
              opponent: { name: 'Team b', teamSlug: 'b' },
            },
            { outcome: 't', score: 0, opponent: { name: 'Team c', teamSlug: 'c' } },
          ],
          2,
        ),
        team('b', [{ outcome: 'l', score: -2 }, null]),
        team('c', [null, { outcome: 't', score: 0 }]),
      ],
    } satisfies League.TeamStandingsTable);
    fixture.componentRef.setInput('rounds', [
      { name: 'Week 1' },
      { name: 'Week 2' },
    ]);
    fixture.componentRef.setInput('latestRound', 0);
    fixture.componentRef.setInput('cuts', [{ after: 2, label: 'Playoffs' }]);
    fixture.componentRef.setInput('ownTeamId', 'b');
    fixture.componentRef.setInput('tournamentBase', ['/', 't']);
    fixture.detectChanges();
    element = fixture.nativeElement;
  });

  it('lines every team up on one slot per round', () => {
    const trails = [...element.querySelectorAll('tbody tr:not(.cut)')].map(
      (row) => row.querySelectorAll('.trail__slot').length,
    );
    expect(trails).toEqual([2, 2, 2]);
  });

  it('links a played round to its matchup and names the opponent', () => {
    const played = element.querySelector('a.trail__slot[href]');
    expect(played?.getAttribute('href')).toBe('/t/matchups/m1');
    expect(played?.getAttribute('aria-label')).toBe(
      'Week 1: Won 2–0 vs Team b',
    );
  });

  it('shows an upcoming round with the opponent instead of a result', () => {
    const upcoming = element.querySelectorAll('.trail__slot--upcoming');
    expect(upcoming).toHaveLength(2);
    expect(upcoming[0].getAttribute('aria-label')).toBe('Week 2: vs Team c');
    expect(upcoming[0].querySelector('pdz-result-box')).toBeNull();
  });

  it('draws the playoff line under the last team through', () => {
    const rows = [...element.querySelectorAll('tbody tr')];
    expect(rows.map((row) => row.classList.contains('cut'))).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(rows[2].textContent).toContain('Playoffs');
  });

  it("tints the viewer's row and shows rank movement", () => {
    const rows = element.querySelectorAll('tbody tr');
    expect(rows[1].classList).toContain('pdz-table__row--you');
    expect(rows[0].querySelector('.rank__move--up')?.textContent).toContain(
      '2',
    );
  });
});
