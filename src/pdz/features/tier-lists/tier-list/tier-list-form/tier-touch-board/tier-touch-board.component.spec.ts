import { provideHttpClient } from '@angular/common/http';
import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import { LeagueTier, TierPokemon } from '@pdz/features/tier-lists/tier-list.model';
import { provideAuthStub } from '@pdz/core/testing/auth-stub';
import { TierTouchBoardComponent } from './tier-touch-board.component';

const mon = (id: string): TierPokemon => ({
  id,
  name: id,
  types: ['Normal'],
  stats: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 },
  bst: 6,
});

const group = (name: string, ...ids: string[]): LeagueTier => ({
  name,
  pokemon: ids.map(mon),
});

describe('TierTouchBoardComponent', () => {
  let fixture: ComponentFixture<TierTouchBoardComponent>;
  let element: HTMLElement;

  function render(tiers: LeagueTier[], untiered: LeagueTier): void {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideAuthStub()],
    });
    fixture = TestBed.createComponent(TierTouchBoardComponent);
    fixture.componentRef.setInput('tiers', tiers);
    fixture.componentRef.setInput('untiered', untiered);
    fixture.componentRef.setInput('banned', group('Banned', 'mew'));
    fixture.componentRef.setInput('selected', new Set());
    fixture.componentRef.setInput('flashed', new Set());
    fixture.detectChanges();
    element = fixture.nativeElement;
  }

  const icon = (id: string) =>
    element.querySelector<HTMLElement>(`[data-pokemon-id="${id}"]`);
  const targets = () =>
    Array.from(
      element.querySelectorAll<HTMLButtonElement>('.tier__header--target'),
    );
  const press = (id: string, type: string, clientY = 0) =>
    icon(id)!.dispatchEvent(
      new MouseEvent(type, { bubbles: true, button: 0, clientX: 0, clientY }),
    );

  it('shows untiered, banned and every tier at once', () => {
    render([group('S', 'arbok')], group('Untiered', 'ditto'));
    for (const id of ['arbok', 'ditto', 'mew']) expect(icon(id)).not.toBeNull();
  });

  it('filters every column by the search but keeps the columns', () => {
    render([group('S', 'arbok')], group('Untiered', 'ditto'));
    fixture.componentRef.setInput('search', 'ditto');
    fixture.detectChanges();
    expect(icon('ditto')).not.toBeNull();
    expect(icon('arbok')).toBeNull();
    expect(element.querySelectorAll('.tier')).toHaveLength(3);
  });

  it('opens the move and ability bans from the banned column', () => {
    render([group('S', 'arbok')], group('Untiered'));
    fixture.componentRef.setInput('banCount', 3);
    fixture.detectChanges();
    const opened = jest.fn();
    fixture.componentInstance.editBans.subscribe(opened);
    const button = element.querySelector<HTMLButtonElement>('.tier--banned .bans')!;

    expect(button.getAttribute('aria-label')).toBe('Banned moves and abilities: 3');
    button.click();
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('turns the other headers into targets for the selection', () => {
    const tiers = [group('S', 'arbok'), group('A')];
    render(tiers, group('Untiered', 'ditto'));
    const placed: LeagueTier[] = [];
    fixture.componentInstance.placed.subscribe((tier) => placed.push(tier));
    expect(targets()).toHaveLength(0);

    fixture.componentRef.setInput('selected', new Set(['arbok']));
    fixture.detectChanges();
    expect(targets().map((t) => t.getAttribute('aria-label'))).toEqual([
      'Move to Untiered',
      'Move to Banned',
      'Move to A',
    ]);
    targets()[2].click();
    expect(placed).toEqual([tiers[1]]);
  });

  it('places the selection when the empty part of a column is tapped', () => {
    const tiers = [group('S', 'arbok'), group('A')];
    render(tiers, group('Untiered'));
    const placed: LeagueTier[] = [];
    fixture.componentInstance.placed.subscribe((tier) => placed.push(tier));
    const column = element.querySelectorAll<HTMLElement>('.tiers .tier__list')[1];
    column.click();
    expect(placed).toEqual([]);

    fixture.componentRef.setInput('selected', new Set(['arbok']));
    fixture.detectChanges();
    column.click();
    expect(placed).toEqual([tiers[1]]);
  });

  it('opens details on a long press without selecting', fakeAsync(() => {
    render([group('S', 'arbok')], group('Untiered'));
    const details: string[] = [];
    const toggled: string[] = [];
    fixture.componentInstance.details.subscribe((p) => details.push(p.id));
    fixture.componentInstance.toggled.subscribe((e) =>
      toggled.push(e.pokemon.id),
    );

    press('arbok', 'pointerdown');
    tick(500);
    press('arbok', 'click');
    expect(details).toEqual(['arbok']);
    expect(toggled).toEqual([]);

    press('arbok', 'pointerdown');
    press('arbok', 'pointerup');
    press('arbok', 'click');
    tick(500);
    expect(details).toEqual(['arbok']);
    expect(toggled).toEqual(['arbok']);
  }));

  it('does not open details while scrolling', fakeAsync(() => {
    render([group('S', 'arbok')], group('Untiered'));
    const details: string[] = [];
    fixture.componentInstance.details.subscribe((p) => details.push(p.id));
    press('arbok', 'pointerdown');
    press('arbok', 'pointermove', 40);
    tick(500);
    expect(details).toEqual([]);
  }));
});
