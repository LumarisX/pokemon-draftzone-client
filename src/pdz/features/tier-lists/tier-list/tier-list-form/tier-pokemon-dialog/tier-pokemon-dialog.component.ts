import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DataService } from '@pdz/core/services/data.service';
import { Pokemon } from '@pdz/core/utils/pokemon';
import { TierPokemon } from '@pdz/features/tier-lists/tier-list.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  PokemonDetails,
  PokemonDetailsComponent,
} from '@pdz/shared/data/pokemon-details/pokemon-details.component';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

export interface TierGroup {
  name: string;
  cost?: number;
}

export type TierForme = { id: string; name: string };

export interface TierPokemonDialogData {
  pokemon: TierPokemon;
  tiers: TierGroup[];
  untiered?: TierGroup;
  banned?: TierGroup;
  ruleset?: string;
  listBannedAbilities: readonly string[];
  groupOf(pokemon: TierPokemon): TierGroup | undefined;
  neighbor(pokemon: TierPokemon, direction: 'prev' | 'next'): TierPokemon | undefined;
  show(pokemon: TierPokemon): void;
  moveTo(pokemon: TierPokemon, group: TierGroup): void;
  setBannedAbilities(pokemon: TierPokemon, banned: string[]): void;
  setFormes(pokemon: TierPokemon, formes: TierForme[]): void;
  setNotes(pokemon: TierPokemon, notes: string): void;
}

type FormesLoad =
  | { id: string; state: 'loading' }
  | { id: string; state: 'error' }
  | { id: string; state: 'ready'; formes: Pokemon[] };

const ARROW_KEY_OWNERS =
  'input, textarea, pdz-select, pdz-segmented, [role="radiogroup"], [role="listbox"], [role="menu"]';

@Component({
  selector: 'pdz-tier-pokemon-dialog',
  imports: [
    ButtonComponent,
    FieldComponent,
    InputDirective,
    PokemonDetailsComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  templateUrl: './tier-pokemon-dialog.component.html',
  styleUrl: './tier-pokemon-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    tabindex: '-1',
    autofocus: '',
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class TierPokemonDialogComponent {
  private readonly dataService = inject(DataService);
  private readonly ref = inject(DialogRef);
  readonly data = inject<TierPokemonDialogData>(DIALOG_DATA);

  readonly pokemon = signal(this.data.pokemon);
  private readonly revision = signal(0);

  readonly group = computed(() => {
    this.revision();
    return this.data.groupOf(this.pokemon());
  });

  readonly hasPrev = computed(() => {
    this.revision();
    return !!this.data.neighbor(this.pokemon(), 'prev');
  });

  readonly hasNext = computed(() => {
    this.revision();
    return !!this.data.neighbor(this.pokemon(), 'next');
  });

  readonly allowedAbilities = linkedSignal(() => {
    const pokemon = this.pokemon();
    const own = pokemon.bannedAbilities ?? [];
    return new Set(
      (pokemon.abilities ?? []).filter(
        (ability) => !own.includes(ability) && !this.isListBanned(ability),
      ),
    );
  });

  readonly selectedFormes = linkedSignal(
    () => new Set((this.pokemon().formes ?? []).map((forme) => forme.id)),
  );

  private readonly formesLoad = toSignal(
    toObservable(this.pokemon).pipe(
      switchMap(({ id }) => {
        const ruleset = this.data.ruleset;
        if (!ruleset) return of<FormesLoad>({ id, state: 'ready', formes: [] });
        return this.dataService.getFormes(ruleset, id).pipe(
          map((formes): FormesLoad => ({ id, state: 'ready', formes })),
          catchError(() => of<FormesLoad>({ id, state: 'error' })),
          startWith<FormesLoad>({ id, state: 'loading' }),
        );
      }),
    ),
  );

  readonly formes = computed(() => {
    const load = this.formesLoad();
    if (!load || load.id !== this.pokemon().id) return 'loading';
    return load.state === 'ready' ? load.formes : load.state;
  });

  readonly details = computed<PokemonDetails>(() => {
    const pokemon = this.pokemon();
    const allowed = this.allowedAbilities();
    const formes = this.formes();
    const selected = this.selectedFormes();
    const draftFormes = Array.isArray(formes)
      ? formes.filter((forme) => selected.has(forme.id))
      : (pokemon.formes ?? []);
    return {
      ...pokemon,
      banned: {
        ...pokemon.banned,
        abilities: (pokemon.abilities ?? []).filter(
          (ability) => !allowed.has(ability),
        ),
      },
      draftFormes: draftFormes.length ? draftFormes : undefined,
    };
  });

  constructor() {
    this.syncHeading();
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.target as HTMLElement).closest(ARROW_KEY_OWNERS)) return;
    event.preventDefault();
    this.step(event.key === 'ArrowUp' ? 'prev' : 'next');
  }

  step(direction: 'prev' | 'next'): void {
    const target = this.data.neighbor(this.pokemon(), direction);
    if (!target) return;
    this.pokemon.set(target);
    this.data.show(target);
    this.syncHeading();
  }

  setGroup(group: TierGroup): void {
    if (group === this.group()) return;
    this.data.moveTo(this.pokemon(), group);
    this.revision.update((value) => value + 1);
  }

  isListBanned(ability: string): boolean {
    return this.data.listBannedAbilities.includes(ability);
  }

  toggleAbility(ability: string): void {
    if (this.isListBanned(ability)) return;
    const next = new Set(this.allowedAbilities());
    if (!next.delete(ability)) next.add(ability);
    this.allowedAbilities.set(next);
    const pokemon = this.pokemon();
    this.data.setBannedAbilities(
      pokemon,
      (pokemon.abilities ?? []).filter(
        (name) => !next.has(name) && !this.isListBanned(name),
      ),
    );
  }

  toggleForme(forme: Pokemon): void {
    const formes = this.formes();
    if (!Array.isArray(formes)) return;
    const next = new Set(this.selectedFormes());
    if (!next.delete(forme.id)) next.add(forme.id);
    this.selectedFormes.set(next);
    this.data.setFormes(
      this.pokemon(),
      formes
        .filter((option) => next.has(option.id))
        .map(({ id, name }) => ({ id, name })),
    );
  }

  setNotes(event: Event): void {
    this.data.setNotes(
      this.pokemon(),
      (event.target as HTMLInputElement).value,
    );
  }

  private syncHeading(): void {
    this.ref.update({ heading: this.pokemon().name });
  }
}
