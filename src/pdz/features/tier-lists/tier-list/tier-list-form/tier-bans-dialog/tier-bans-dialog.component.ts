import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DataService } from '@pdz/core/services/data.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { DIALOG_DATA, DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { TierPokemon } from '@pdz/features/tier-lists/tier-list.model';
import { ListBans, toBanId } from '@pdz/features/tier-lists/tier-list/tier-list.utils';

export interface TierBansDialogData {
  bans: ListBans;
  ruleset?: string;
  pokemon: readonly TierPokemon[];
}

const byName = (a: string, b: string) => a.localeCompare(b);

@Component({
  selector: 'pdz-tier-bans-dialog',
  imports: [
    ButtonComponent,
    ChipComponent,
    FieldComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  templateUrl: './tier-bans-dialog.component.html',
  styleUrl: './tier-bans-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TierBansDialogComponent {
  private readonly dataService = inject(DataService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly data = inject<TierBansDialogData>(DIALOG_DATA);
  protected readonly ref = inject(DialogRef) as DialogRef<ListBans>;

  readonly moves = signal([...this.data.bans.moves].sort(byName));
  readonly abilities = signal([...this.data.bans.abilities].sort(byName));

  private readonly allMoves = signal<string[] | null>(null);
  readonly movesFailed = signal(false);
  readonly movesLoading = computed(() => !this.allMoves() && !this.movesFailed());

  readonly moveOptions = computed(() => {
    const banned = new Set(this.moves().map(toBanId));
    return (this.allMoves() ?? []).filter((move) => !banned.has(toBanId(move)));
  });

  private readonly abilityCounts = this.countAbilities();

  readonly abilityOptions = computed(() => {
    const banned = new Set(this.abilities());
    return this.abilityCounts.filter(({ name }) => !banned.has(name));
  });

  constructor() {
    this.loadMoves();
  }

  loadMoves(): void {
    this.movesFailed.set(false);
    this.dataService
      .getLearnsets(this.data.ruleset)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ moves }) =>
          this.allMoves.set(moves.map((move) => move.name).sort(byName)),
        error: () => this.movesFailed.set(true),
      });
  }

  addMove(move: string | null): void {
    if (move) this.moves.update((moves) => [...moves, move].sort(byName));
  }

  removeMove(move: string): void {
    this.moves.update((moves) => moves.filter((name) => name !== move));
  }

  addAbility(ability: string | null): void {
    if (ability)
      this.abilities.update((abilities) => [...abilities, ability].sort(byName));
  }

  removeAbility(ability: string): void {
    this.abilities.update((abilities) =>
      abilities.filter((name) => name !== ability),
    );
  }

  apply(): void {
    this.ref.close({ moves: this.moves(), abilities: this.abilities() });
  }

  private countAbilities(): { name: string; users: string }[] {
    const counts = new Map<string, number>();
    for (const pokemon of this.data.pokemon)
      for (const ability of new Set(pokemon.abilities))
        counts.set(ability, (counts.get(ability) ?? 0) + 1);
    return [...counts]
      .sort(([a], [b]) => byName(a, b))
      .map(([name, count]) => ({ name, users: `${count} Pokémon` }));
  }
}
