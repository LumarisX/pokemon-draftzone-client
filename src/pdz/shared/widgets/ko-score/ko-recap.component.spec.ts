import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideAuthStub } from '@pdz/core/testing/auth-stub';
import { koKey } from './ko-graph.model';
import { KoRecapComponent, KoRecapGame } from './ko-recap.component';

const PIKACHU = koKey('side1', 'pikachu');
const GARCHOMP = koKey('side1', 'garchomp');
const GENGAR = koKey('side2', 'gengar');
const SNORLAX = koKey('side2', 'snorlax');

const game: KoRecapGame = {
  rosters: {
    side1: [
      { id: 'pikachu', name: 'Pikachu' },
      { id: 'garchomp', name: 'Garchomp' },
    ],
    side2: [
      { id: 'gengar', name: 'Gengar' },
      { id: 'snorlax', name: 'Snorlax' },
    ],
  },
  graph: {
    states: {
      [PIKACHU]: 'played',
      [GARCHOMP]: 'back',
      [GENGAR]: 'fainted',
      [SNORLAX]: 'fainted',
    },
    edges: [
      { from: PIKACHU, to: GENGAR, indirect: false, note: 'Volt Tackle' },
    ],
  },
  kills: null,
};

describe('KoRecapComponent', () => {
  let fixture: ComponentFixture<KoRecapComponent>;
  let host: HTMLElement;

  const mon = (key: string) =>
    host.querySelector<HTMLButtonElement>(`.mon[data-ko-key="${key}"]`)!;
  const chips = () =>
    [...host.querySelectorAll('.chip')].map((chip) => chip.textContent?.trim());
  const click = (element: Element) => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideAuthStub()],
    });
    fixture = TestBed.createComponent(KoRecapComponent);
    fixture.componentRef.setInput('game', game);
    fixture.componentRef.setInput('sideNames', { side1: 'Home', side2: 'Away' });
    fixture.detectChanges();
    host = fixture.nativeElement;
    document.body.appendChild(host);
  });

  afterEach(() => host.remove());

  it('keeps unused Pokémon off the board and on the bench', () => {
    expect(host.querySelectorAll('.mon')).toHaveLength(3);
    expect(mon(GARCHOMP)).toBeNull();
    expect(
      host.querySelectorAll('.bench pdz-sprite[data-state="benched"]'),
    ).toHaveLength(1);
  });

  it('shows the sheets as brought when nobody was marked as played', () => {
    fixture.componentRef.setInput('game', {
      ...game,
      graph: { states: {}, edges: [] },
    });
    fixture.detectChanges();

    expect(host.querySelectorAll('.mon')).toHaveLength(0);
    expect(host.querySelectorAll('.bench pdz-sprite')).toHaveLength(4);
    expect(host.querySelectorAll('[data-state="benched"]')).toHaveLength(0);
    expect(host.querySelector('.bench__label')?.textContent).toBe('Brought');
  });

  it('shows the note on a tapped arrow and clears on a tap elsewhere', () => {
    expect(chips()).toEqual([]);

    click(host.querySelector('.wires__hit')!);
    expect(chips()).toEqual(['Volt Tackle']);

    click(document.body);
    expect(chips()).toEqual([]);
  });

  it('marks an arrow that has a note with a dot until its note is open', () => {
    expect(host.querySelectorAll('.wires__dot')).toHaveLength(1);

    click(host.querySelector('.wires__hit')!);
    expect(host.querySelectorAll('.wires__dot')).toHaveLength(0);
  });

  it('only lights up an arrow that has no note', () => {
    fixture.componentRef.setInput('game', {
      ...game,
      graph: {
        ...game.graph,
        edges: [{ from: PIKACHU, to: GENGAR, indirect: false, note: '' }],
      },
    });
    fixture.detectChanges();
    expect(host.querySelectorAll('.wires__dot')).toHaveLength(0);

    click(host.querySelector('.wires__hit')!);
    expect(host.querySelectorAll('.wires__line--active')).toHaveLength(1);
    expect(chips()).toEqual([]);
  });

  it('shows nothing for a faint with no recorded attacker', () => {
    click(mon(SNORLAX));
    expect(chips()).toEqual([]);
  });

  it('describes each Pokémon for screen readers', () => {
    expect(mon(GENGAR).getAttribute('aria-label')).toBe(
      'Gengar: Fainted, knocked out by Pikachu, Volt Tackle',
    );
    expect(mon(PIKACHU).getAttribute('aria-label')).toBe(
      'Pikachu: Survived, knocked out Gengar',
    );
  });
});
