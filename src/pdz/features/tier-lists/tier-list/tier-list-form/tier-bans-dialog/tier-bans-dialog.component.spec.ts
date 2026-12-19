import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DataService } from '@pdz/core/services/data.service';
import { DIALOG_DATA, DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { of, throwError } from 'rxjs';
import { TierPokemon } from '@pdz/features/tier-lists/tier-list.model';
import { TierBansDialogComponent } from './tier-bans-dialog.component';

const mon = (id: string, abilities: string[]) =>
  ({ id, name: id, abilities }) as unknown as TierPokemon;

const LEARNSETS = {
  moves: [
    { id: 'batonpass', name: 'Baton Pass' },
    { id: 'lastrespects', name: 'Last Respects' },
  ],
  learnsets: {},
};

describe('TierBansDialogComponent', () => {
  const close = jest.fn();
  const getLearnsets = jest.fn();
  let fixture: ComponentFixture<TierBansDialogComponent>;

  function open(moves: string[] = [], abilities: string[] = []) {
    TestBed.configureTestingModule({
      imports: [TierBansDialogComponent],
      providers: [
        { provide: DataService, useValue: { getLearnsets } },
        { provide: DialogRef, useValue: { close } },
        {
          provide: DIALOG_DATA,
          useValue: {
            bans: { moves, abilities },
            ruleset: 'Gen9 NatDex',
            pokemon: [mon('glalie', ['Moody', 'Ice Body']), mon('octillery', ['Moody'])],
          },
        },
      ],
    });
    fixture = TestBed.createComponent(TierBansDialogComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  const pickers = () =>
    fixture.debugElement
      .queryAll(By.directive(SelectComponent))
      .map((el) => el.componentInstance as SelectComponent);

  beforeEach(() => {
    close.mockReset();
    getLearnsets.mockReset().mockReturnValue(of(LEARNSETS));
  });

  it('bans what is picked and clears the picker for the next one', () => {
    const dialog = open();
    const [moves, abilities] = pickers();

    moves.value.set('Baton Pass');
    abilities.value.set('Moody');
    fixture.detectChanges();

    expect(moves.value()).toBeNull();
    expect(abilities.value()).toBeNull();
    expect(dialog.moveOptions()).toEqual(['Last Respects']);

    dialog.apply();
    expect(close).toHaveBeenCalledWith({ moves: ['Baton Pass'], abilities: ['Moody'] });
  });

  it('says how many Pokémon have each ability', () => {
    expect(open().abilityOptions()).toEqual([
      { name: 'Ice Body', users: '1 Pokémon' },
      { name: 'Moody', users: '2 Pokémon' },
    ]);
  });

  it('allows a banned move again', () => {
    const dialog = open(['batonpass']);
    expect(dialog.moveOptions()).toEqual(['Last Respects']);

    dialog.removeMove('batonpass');
    expect(dialog.moveOptions()).toEqual(['Baton Pass', 'Last Respects']);
  });

  it('keeps the bans and offers a retry when the moves do not load', () => {
    getLearnsets.mockReturnValue(throwError(() => new Error('offline')));
    const dialog = open(['Baton Pass']);

    expect(dialog.movesFailed()).toBe(true);
    expect(dialog.moves()).toEqual(['Baton Pass']);

    getLearnsets.mockReturnValue(of(LEARNSETS));
    dialog.loadMoves();
    expect(dialog.movesFailed()).toBe(false);
    expect(dialog.moveOptions()).toEqual(['Last Respects']);
  });
});
