import {
  buildMatchupImage,
  imageHeight,
  MatchupImagePokemon,
  panelHeight,
  TILES_PER_LINE,
} from './matchup-image';
import { MatchupData, SummaryPokemon } from './matchup-interface';
import { DEFAULT_TEAM_LOGO } from '@pdz/shared/images/team-logo/team-logo.component';

function mon(
  id: string,
  spe: number,
  capt?: SummaryPokemon['capt'],
): SummaryPokemon {
  return {
    id,
    name: id[0].toUpperCase() + id.slice(1),
    capt,
    baseStats: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe },
  } as SummaryPokemon;
}

function data(overrides: Partial<MatchupData['details']> = {}): MatchupData {
  return {
    summary: [
      {
        teamName: 'Lumaris Lions',
        coach: 'Lumaris',
        team: [mon('pikachu', 90, { tera: ['Electric'] }), mon('snorlax', 30)],
      },
      {
        teamName: 'Rival Rams',
        coach: '  ',
        team: [mon('garchomp', 102, { z: ['Dragon'], dmax: true })],
      },
    ],
    details: {
      leagueName: 'Test League',
      stage: 'Week 3',
      format: 'Singles',
      ruleset: 'Gen9 NatDex',
      level: 100,
      ...overrides,
    },
  } as unknown as MatchupData;
}

function roster(count: number): MatchupImagePokemon[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `mon${index}`,
    name: `Mon ${index}`,
    speed: 100,
    marks: [],
  }));
}

describe('buildMatchupImage', () => {
  it('titles the image with the stage and lists the match facts', () => {
    const image = buildMatchupImage(data(), 'Sat, Dec 6, 7:00 PM');

    expect(image.eyebrow).toBe('Test League');
    expect(image.title).toBe('Week 3');
    expect(image.detail).toBe('Singles · Gen9 NatDex · Sat, Dec 6, 7:00 PM');
  });

  it('leaves out facts that are missing', () => {
    const image = buildMatchupImage(data({ leagueName: ' ', stage: '' }), null);

    expect(image.eyebrow).toBeNull();
    expect(image.title).toBe('Matchup');
    expect(image.detail).toBe('Singles · Gen9 NatDex');
  });

  it('keeps each roster in order with speed and captain marks', () => {
    const [team1, team2] = buildMatchupImage(data(), null).sides;

    expect(team1.coach).toBe('Lumaris');
    expect(team1.roster).toEqual([
      expect.objectContaining({ id: 'pikachu', speed: 90, marks: ['tera'] }),
      expect.objectContaining({ id: 'snorlax', speed: 30, marks: [] }),
    ]);
    expect(team2.coach).toBeNull();
    expect(team2.roster[0].marks).toEqual(['z', 'dmax']);
  });

  it('shows no logo for teams that never have one', () => {
    const [team1, team2] = buildMatchupImage(data(), null).sides;

    expect(team1.logo).toBeUndefined();
    expect(team2.logo).toBeUndefined();
  });

  it('falls back to the DraftZone logo for a league team without one', () => {
    const league = data();
    league.summary[0].logo = 'league-uploads/lions.png';
    league.summary[1].logo = null;
    const [team1, team2] = buildMatchupImage(league, null).sides;

    expect(team1.logo).toContain('league-uploads/lions.png');
    expect(team2.logo).toBe(DEFAULT_TEAM_LOGO);
  });
});

describe('image height', () => {
  it('grows a panel by a line once the roster passes a full line', () => {
    const one = panelHeight({ roster: roster(TILES_PER_LINE) });
    const two = panelHeight({ roster: roster(TILES_PER_LINE + 1) });

    expect(two).toBeGreaterThan(one);
    expect(panelHeight({ roster: [] })).toBe(one);
  });

  it('sizes the image to the taller side', () => {
    const short = { name: 'A', coach: null, roster: roster(2) };
    const tall = { name: 'B', coach: null, roster: roster(TILES_PER_LINE * 2) };

    expect(imageHeight({ sides: [short, tall] })).toBe(
      imageHeight({ sides: [tall, short] }),
    );
    expect(imageHeight({ sides: [short, tall] })).toBeGreaterThan(
      imageHeight({ sides: [short, short] }),
    );
  });
});
