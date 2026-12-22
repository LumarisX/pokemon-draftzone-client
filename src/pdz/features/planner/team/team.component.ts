import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDragPreview,
  CdkDropList,
} from '@angular/cdk/drag-drop';
import { DecimalPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  Input,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonSearchComponent } from '@pdz/shared/dropdowns/pokemon-search/pokemon-search.component';
import { tierNamesCost } from '@pdz/shared/dropdowns/pokemon-search/pokemon-search-rows';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import {
  MeterComponent,
  MeterPart,
} from '@pdz/shared/data/meter/meter.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { maxAffordableCost } from '@pdz/features/tools/pokemon-search/recommend/rank-by-fit';
import { BehaviorSubject } from 'rxjs';
import {
  PlannerContext,
  PlannerPokemon,
  reservedTiers,
  rosterChanges,
} from '../planner-context';
import { LockedSlots, moveAcrossLockLine, toggleLock } from '../planner-lock';
import { PlannerPool } from '../planner-pool';
import { DraftFormGroup, TeamFormGroup } from '../planner.component';

const LOCK_LINE = 'lock-line';
const GLIDE_MS = 220;

@Component({
  selector: 'pdz-planner-team',
  styleUrl: './team.component.scss',
  templateUrl: './team.component.html',
  imports: [
    DecimalPipe,
    FormsModule,
    ReactiveFormsModule,
    CdkDrag,
    CdkDragHandle,
    CdkDragPreview,
    CdkDropList,
    IconComponent,
    PokemonSearchComponent,
    SpriteComponent,
    ButtonComponent,
    HelpComponent,
    MeterComponent,
  ],
})
export class PlannerTeamComponent {
  @Input() draftFormGroup?: DraftFormGroup;

  readonly context = input<PlannerContext | null>(null);
  readonly pool = input<PlannerPool | null>(null);
  readonly valuesFixed = input(false);

  private readonly tierOptions = new Map<
    string,
    { source: DraftPokemon[]; options$: BehaviorSubject<DraftPokemon[]> }
  >();

  private readonly injector = inject(Injector);
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  private readonly cheapest = computed(() => {
    const costs = [...(this.pool()?.tiers.values() ?? [])]
      .map((entry) => entry.cost)
      .filter((cost): cost is number => cost !== null);
    return costs.length ? Math.min(...costs) : null;
  });

  protected readonly lockLine = LOCK_LINE;
  protected readonly hoveredRow = signal<TeamFormGroup | null>(null);
  protected readonly hoveredPart = signal<TeamFormGroup | null>(null);

  get teamControls() {
    return this.draftFormGroup?.controls.team.controls ?? [];
  }

  get lockedCount(): number {
    return this.teamControls.filter((control) => control.controls.locked.value)
      .length;
  }

  get lockedPoints(): number {
    return this.teamControls.reduce(
      (sum, control) =>
        control.controls.locked.value
          ? sum + (control.controls.value.value ?? 0)
          : sum,
      0,
    );
  }

  get hasLockLine(): boolean {
    return this.lockedCount > 0 || this.team.length > 0;
  }

  get rows(): (TeamFormGroup | typeof LOCK_LINE)[] {
    const controls = this.teamControls;
    if (!this.hasLockLine) return controls;
    const locked = this.lockedCount;
    return [...controls.slice(0, locked), LOCK_LINE, ...controls.slice(locked)];
  }

  private get pricedControls(): TeamFormGroup[] {
    return this.teamControls.filter(
      (control) => (control.controls.value.value ?? 0) > 0,
    );
  }

  get budgetParts(): MeterPart[] {
    return this.pricedControls.map((control) => ({
      value: control.controls.value.value ?? 0,
      soft: !control.controls.locked.value,
    }));
  }

  get activePart(): number | null {
    const active = this.hoveredRow() ?? this.hoveredPart();
    return active ? this.pricedControls.indexOf(active) : null;
  }

  onPartHover(index: number | null): void {
    this.hoveredPart.set(
      index === null ? null : (this.pricedControls[index] ?? null),
    );
  }

  get min(): number {
    return this.draftFormGroup?.controls.min.value ?? 0;
  }

  get isPoints(): boolean {
    return (
      !this.draftFormGroup ||
      this.draftFormGroup.controls.system.value === 'points'
    );
  }

  takenIdsFor(index: number): (string | undefined)[] {
    return this.teamControls
      .filter((_, position) => position !== index)
      .map((control) => control.controls.pokemon.value?.id);
  }

  get remainingPokemon(): number {
    const tiered = this.teamControls.filter(
      (control) => control.controls.pokemon.value?.id,
    ).length;
    return Math.max(this.min - tiered, 1);
  }

  get usedPoints(): number {
    return this.teamControls.reduce(
      (sum, control) => sum + (control.controls.value.value ?? 0),
      0,
    );
  }

  get remainingPoints(): number {
    return (
      (this.draftFormGroup?.controls.totalPoints.value ?? 0) - this.usedPoints
    );
  }

  get remainingAbs(): number {
    return Math.abs(this.remainingPoints);
  }

  get team(): PlannerPokemon[] {
    return this.teamControls
      .map((control) => control.controls.pokemon.value)
      .filter((pokemon): pokemon is PlannerPokemon => !!pokemon?.id);
  }

  get changes(): { added: PlannerPokemon[]; dropped: PlannerPokemon[] } {
    return rosterChanges(this.team, this.context()?.roster ?? []);
  }

  get unmetRequirements(): { tierName: string; have: number; required: number }[] {
    const requirements = this.context()?.tierRequirements ?? [];
    if (!requirements.length) return [];
    const counts = new Map<string, number>();
    for (const control of this.teamControls) {
      if (!control.controls.pokemon.value?.id) continue;
      const tier = control.controls.tier.value;
      counts.set(tier, (counts.get(tier) ?? 0) + 1);
    }
    return requirements
      .map((requirement) => ({
        tierName: requirement.tierName,
        have: counts.get(requirement.tierName) ?? 0,
        required: requirement.required,
      }))
      .filter((requirement) => requirement.have < requirement.required);
  }

  get reserved(): (string | null)[] {
    return reservedTiers(
      this.teamControls.map((control) => ({
        id: control.controls.pokemon.value?.id,
        tier: control.controls.tier.value,
        locked: control.controls.locked.value,
      })),
      this.context()?.tierRequirements ?? [],
      this.min,
    );
  }

  optionsFor(
    tier: string | null,
  ): BehaviorSubject<DraftPokemon[]> | undefined {
    const pool = this.pool();
    if (!pool || !tier) return pool?.options$;
    const source = pool.options$.value;
    const cached = this.tierOptions.get(tier);
    if (cached?.source === source) return cached.options$;
    const options$ = new BehaviorSubject(
      source.filter((option) => pool.tiers.get(option.id)?.tier === tier),
    );
    this.tierOptions.set(tier, { source, options$ });
    return options$;
  }

  maxCostFor(control: TeamFormGroup): number | null {
    const cheapest = this.cheapest();
    if (cheapest === null || !this.isPoints) return null;
    const { pokemon, value } = control.controls;
    const others = this.team.length - (pokemon.value?.id ? 1 : 0);
    return maxAffordableCost({
      left: this.remainingPoints + (value.value ?? 0),
      requiredLeft: Math.max(0, this.min - others),
      cheapest,
    });
  }

  isOffList(control: TeamFormGroup): boolean {
    const id = control.controls.pokemon.value?.id;
    const pool = this.pool();
    return !!id && !!pool && !pool.tiers.has(id);
  }

  detailFor(control: TeamFormGroup): string {
    const { pokemon, tier, value } = control.controls;
    if (!pokemon.value?.id || !this.valuesFixed() || !this.isPoints) return '';
    return tierNamesCost(tier.value, value.value) ? '' : tier.value;
  }

  noteFor(control: TeamFormGroup): string {
    const id = control.controls.pokemon.value?.id;
    if (!id || !this.valuesFixed()) return '';
    if (this.isOffList(control)) return 'Not on the tier list';

    const context = this.context();
    if (!context) return '';
    const owner = context.owners.get(id);
    if (owner) return `From ${owner.teamName}`;
    const onRoster = context.roster.some((pokemon) => pokemon.id === id);
    return context.roster.length && !onRoster ? 'Added' : '';
  }

  toggleLock(slot: number, event: Event): void {
    const handle = event.currentTarget as HTMLElement;
    this.glide(() =>
      this.applySlots(toggleLock(this.teamControls, this.lockedCount, slot)),
    );
    afterNextRender(() => handle.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  private applySlots({ slots, locked }: LockedSlots<TeamFormGroup>): void {
    const team = this.draftFormGroup?.controls.team;
    if (!team) return;
    team.controls.splice(0, team.controls.length, ...slots);
    slots.forEach((slot, index) =>
      slot.controls.locked.setValue(index < locked, { emitEvent: false }),
    );
    team.updateValueAndValidity();
  }

  private glide(change: () => void): void {
    const rows = Array.from(this.list()?.nativeElement.children ?? []);
    const before = rows.map((row) => row.getBoundingClientRect().top);
    change();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    afterNextRender(
      () =>
        rows.forEach((row, index) => {
          const offset = before[index] - row.getBoundingClientRect().top;
          if (!row.isConnected || !offset) return;
          row.animate(
            [
              { transform: `translateY(${offset}px)` },
              { transform: 'translateY(0)' },
            ],
            { duration: GLIDE_MS, easing: 'ease-out' },
          );
        }),
      { injector: this.injector },
    );
  }

  onClear(index: number): void {
    const controls = this.teamControls[index].controls;
    controls.tier.setValue('');
    controls.value.setValue(null);
  }

  get clearableCount(): number {
    return this.teamControls.filter(
      (control) =>
        !control.controls.locked.value &&
        (control.controls.pokemon.value ||
          control.controls.value.value !== null ||
          control.controls.tier.value),
    ).length;
  }

  clearTeam(): void {
    if (!this.clearableCount) return;

    this.teamControls.forEach((control) => {
      if (control.controls.locked.value) return;
      control.controls.pokemon.setValue(null);
      control.controls.tier.setValue('');
      control.controls.value.setValue(null);
    });
  }

  get matchesRoster(): boolean {
    const { added, dropped } = this.changes;
    return !added.length && !dropped.length;
  }

  resetToRoster(): void {
    const roster = this.context()?.roster ?? [];
    const kept = new Set<string>();
    const open: TeamFormGroup[] = [];

    for (const control of this.teamControls) {
      const id = control.controls.pokemon.value?.id;
      if (control.controls.locked.value && id) kept.add(id);
      else open.push(control);
    }

    const missing = roster.filter((pokemon) => !kept.has(pokemon.id));
    open.forEach((control, index) => {
      control.controls.pokemon.setValue(missing[index] ?? null, {
        emitEvent: false,
      });
      control.controls.locked.setValue(!!missing[index], { emitEvent: false });
    });
    this.draftFormGroup?.controls.team.updateValueAndValidity();
  }

  restore(pokemon: PlannerPokemon): void {
    const slot = this.teamControls.find(
      (control) =>
        !control.controls.locked.value && !control.controls.pokemon.value?.id,
    );
    slot?.controls.pokemon.setValue({ id: pokemon.id, name: pokemon.name });
  }

  drop(event: CdkDragDrop<unknown>): void {
    if (!this.hasLockLine || event.previousIndex === event.currentIndex) return;
    this.applySlots(
      moveAcrossLockLine(
        this.teamControls,
        this.lockedCount,
        event.previousIndex,
        event.currentIndex,
        (slot) => !!slot.controls.pokemon.value?.id,
      ),
    );
  }
}
