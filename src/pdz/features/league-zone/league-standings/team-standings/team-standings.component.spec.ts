import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { League } from '@pdz/features/league-zone/league.interface';
import { TrailSlot, ribbonSlots } from '../standings.model';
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
    const trails = [...element.querySelectorAll('.standings__row')].map(
      (row) => row.querySelectorAll('.trail__slot').length,
    );
    expect(trails).toEqual([2, 2, 2]);
  });

  it('names every round in the header', () => {
    const heads = [...element.querySelectorAll('.trail__head')].map((head) =>
      head.textContent?.trim(),
    );
    expect(heads).toEqual(['1', '2']);
  });

  it('links a played round to its matchup and names the opponent', () => {
    const played = element.querySelector('a.trail__slot[href]');
    expect(played?.getAttribute('href')).toBe('/t/matchups/m1');
    expect(played?.getAttribute('aria-label')).toBe(
      'Week 1: Won 2–0 vs Team b',
    );
  });

  it('shows an upcoming round with the opponent instead of a result', () => {
    const upcoming = element.querySelectorAll('.trail__slot[data-kind="upcoming"]');
    expect(upcoming).toHaveLength(2);
    expect(upcoming[0].getAttribute('aria-label')).toBe('Week 2: vs Team c');
    expect(upcoming[0].querySelector('.trail__label')).toBeNull();
  });

  it('draws the playoff line under the last team through', () => {
    const rows = [...element.querySelectorAll('.standings__row, .cut')];
    expect(rows.map((row) => row.classList.contains('cut'))).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(rows[2].textContent).toContain('Playoffs');
  });

  it("tints the viewer's row and shows rank movement", () => {
    const rows = element.querySelectorAll('.standings__row');
    expect(rows[1].classList).toContain('standings__row--you');
    const move = rows[0].querySelector('.rank__move');
    expect(move?.classList).not.toContain('rank__move--down');
    expect(move?.getAttribute('aria-label')).toBe('Up 2 since last round');
  });
});

describe('ribbonSlots', () => {
  const slot = (round: number, letter: string, narrow = true): TrailSlot => ({
    round,
    kind: letter ? 'played' : 'upcoming',
    result: letter === 'W' ? 'win' : letter ? 'loss' : null,
    letter,
    logo: null,
    opponent: null,
    label: '',
    matchupSlug: null,
    narrow,
  });

  it('joins a streak and labels it on its first round', () => {
    const slots = ribbonSlots([
      slot(0, 'W'),
      slot(1, 'W'),
      slot(2, 'W'),
      slot(3, 'L'),
      slot(4, 'FF'),
      slot(5, ''),
    ]);
    expect(slots.map((s) => s.run)).toEqual([
      'start',
      'mid',
      'end',
      'solo',
      'solo',
      'solo',
    ]);
    expect(slots.map((s) => s.runLabel)).toEqual(['W3', '', '', 'L', 'FF', '']);
  });

  it('relabels a streak cut by the narrow window', () => {
    const slots = ribbonSlots([
      slot(0, 'W', false),
      slot(1, 'W'),
      slot(2, 'W'),
    ]);
    expect(slots.map((s) => s.narrowRun)).toEqual(['solo', 'start', 'end']);
    expect(slots.map((s) => s.narrowLabel)).toEqual(['', 'W2', '']);
  });
});
