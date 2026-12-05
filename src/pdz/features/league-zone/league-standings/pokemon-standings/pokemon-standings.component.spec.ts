import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { League } from '@pdz/features/league-zone/league.interface';
import { PokemonStandingsComponent } from './pokemon-standings.component';

function standing(
  id: string,
  teamName: string,
  kills: number,
  deaths: number,
): League.PokemonStanding {
  return {
    id,
    name: id,
    teamName,
    teamId: teamName,
    coach: `${teamName} coach`,
    record: { brought: 1, kills, deaths, diff: kills - deaths },
  } as League.PokemonStanding;
}

describe('PokemonStandingsComponent', () => {
  let component: PokemonStandingsComponent;
  let fixture: ComponentFixture<PokemonStandingsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PokemonStandingsComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PokemonStandingsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('standingData', [
      standing('pikachu', 'Team A', 1, 3),
      standing('eevee', 'Team B', 4, 0),
      standing('pikachu', 'Team B', 2, 0),
    ]);
    fixture.componentRef.setInput('ownTeamId', 'Team B');
    fixture.detectChanges();
  });

  it('sorts by KOs, most first', () => {
    expect(component.rows().map((row) => row.record.kills)).toEqual([4, 2, 1]);
  });

  it('flips direction when the same column is sorted ascending', () => {
    component.onSort({ active: 'kills', direction: 'asc' });
    expect(component.rows().map((row) => row.record.kills)).toEqual([1, 2, 4]);
  });

  it('sorts by tier, top tier first, untiered last', () => {
    fixture.componentRef.setInput('standingData', [
      { ...standing('pikachu', 'Team A', 1, 3), tier: 'B', tierRank: 1 },
      standing('eevee', 'Team B', 4, 0),
      { ...standing('mew', 'Team B', 2, 0), tier: 'S', tierRank: 0 },
    ]);
    component.onSort({ active: 'tier', direction: 'asc' });
    expect(component.rows().map((row) => row.id)).toEqual([
      'mew',
      'pikachu',
      'eevee',
    ]);
  });

  it("marks the viewer's own team's Pokémon", () => {
    expect(component.rows().map((row) => row.you)).toEqual([true, true, false]);
  });

  it('merges a Pokémon across teams when combined', () => {
    component.setGrouping('combined');
    const pikachu = component.rows().find((row) => row.id === 'pikachu');
    expect(pikachu?.record).toEqual({
      brought: 2,
      kills: 3,
      deaths: 3,
      diff: 0,
    });
    expect(pikachu?.teams.map((team) => team.name)).toEqual([
      'Team A',
      'Team B',
    ]);
    expect(pikachu?.you).toBe(false);
  });

  it("lays each Pokémon's rounds over its team's schedule", () => {
    fixture.componentRef.setInput('teamTable', {
      diffMode: 'game',
      teams: ['Team A', 'Team B'].map((id) => ({
        id,
        name: id,
        coach: '',
        results: [
          { outcome: 'w', score: 1, matchupSlug: `${id}-1` },
          { outcome: 't', score: 0, opponent: { name: 'Team C', teamSlug: 'c' } },
        ],
        streak: 0,
        wins: 1,
        losses: 0,
        gameDiff: 1,
        pokemonDiff: 1,
      })),
    } satisfies League.TeamStandingsTable);
    fixture.componentRef.setInput('rounds', [{ name: 'Week 1' }, { name: 'Week 2' }]);
    fixture.componentRef.setInput('latestRound', 0);
    fixture.componentRef.setInput('tournamentBase', ['/', 't']);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    const kinds = [...element.querySelectorAll('.mons__row')].map((row) =>
      [...row.querySelectorAll('.trail__slot')].map((slot) =>
        slot.getAttribute('data-kind'),
      ),
    );
    expect(kinds).toEqual([
      ['benched', 'upcoming'],
      ['benched', 'upcoming'],
      ['benched', 'upcoming'],
    ]);
    const first = element.querySelector('.trail__slot');
    expect(first?.getAttribute('href')).toBe('/t/matchups/Team%20B-1');
    expect(first?.getAttribute('aria-label')).toBe('Week 1: not brought');
  });

  it('groups the leader cards the same way as the table', () => {
    const element: HTMLElement = fixture.nativeElement;
    const mostKos = () =>
      element.querySelector('.board__list')?.querySelectorAll('li').length;
    expect(mostKos()).toBe(3);
    component.setGrouping('combined');
    fixture.detectChanges();
    expect(mostKos()).toBe(2);
  });

  it('shows one page of rows until expanded', () => {
    fixture.componentRef.setInput('pageSize', 2);
    expect(component.rows()).toHaveLength(2);
    component.expanded.set(true);
    expect(component.rows()).toHaveLength(3);
  });
});
