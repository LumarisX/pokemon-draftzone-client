import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { setNature } from '@pdz/sets';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { SPREADS } from '@pdz/shared/widgets/set-editor/spreads';
import { type FoeRow, MatchupStore } from '../state/matchup-store';
import { OpponentSetEditorComponent } from './opponent-set-editor.component';
import { SetHitComponent } from './set-hit.component';

type RowPace = 'faster' | 'slower' | 'tie';

@Component({
  selector: 'pdz-opponent-sets',
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    HelpComponent,
    IconComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    OpponentSetEditorComponent,
    SetHitComponent,
    SlideToggleComponent,
    SpriteComponent,
  ],
  templateUrl: './opponent-sets.component.html',
  styleUrl: './opponent-sets.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OpponentSetsComponent {
  readonly editable = input(false, { transform: booleanAttribute });

  protected readonly builder = inject(MatchupStore);
  protected readonly spreads = SPREADS;
  protected readonly editing = signal(false);
  protected readonly help = [
    'An up arrow by Speed means you outspeed them.',
    'Arrows by damage show your last edit, green is better for you.',
    'Damage assumes no weather, hazards or stat boosts.',
  ];
  protected readonly paces: Record<RowPace, { icon: string; label: string }> = {
    faster: { icon: 'keyboard_double_arrow_up', label: 'You outspeed' },
    slower: { icon: 'keyboard_double_arrow_down', label: 'They outspeed' },
    tie: { icon: 'equal', label: 'Speed tie with' },
  };

  protected readonly rows = computed(() => {
    const before = this.builder.previousRows();
    const target = this.builder.target();
    return this.builder.rows().map((row) => {
      const was = before?.[row.index];
      return {
        ...row,
        on: row.index === target,
        detail: this.describe(row),
        canEvolve: this.builder.otherFoe(row.set) !== null,
        evolved: this.builder.team.megaOf(row.set)?.mega.id === row.set.id,
        wasDeal: before ? (was?.deal ?? null) : undefined,
        wasTake: before ? (was?.take ?? null) : undefined,
        pace: paceOf(row),
        flipped: was !== undefined && paceOf(was) !== paceOf(row),
      };
    });
  });

  protected readonly takes = computed(() => {
    const before = this.builder.previousTakes();
    return this.builder.takes().map((hit) => ({
      hit,
      was: before?.find((old) => old.move.id === hit.move.id),
    }));
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (this.builder.target() === null || this.editable()) return;
      host
        .querySelector('.foes__item--on')
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  protected toggle(index: number): void {
    this.editing.set(false);
    this.builder.toggleTarget(index);
  }

  protected add(id: string): void {
    this.builder.addFoe(id);
    this.editing.set(true);
  }

  protected evolve(row: FoeRow): void {
    const other = this.builder.otherFoe(row.set);
    if (other) this.builder.updateFoe(row.index, () => other);
  }

  protected reset(): void {
    this.editing.set(false);
    this.builder.resetFoes();
  }

  private describe({ set, species }: FoeRow): string {
    if (!species) return 'Not on their roster';
    const spread = this.builder.foeSpread(set);
    const label =
      SPREADS.find(({ id }) => id === spread)?.label ??
      setNature(set)?.name ??
      'Custom';
    const item = set.item && this.builder.team.names().item(set.item);
    return item ? `${label}, ${item}` : label;
  }
}

function paceOf({ speed, foeSpeed }: FoeRow): RowPace {
  if (foeSpeed === null || speed === foeSpeed) return 'tie';
  return speed > foeSpeed ? 'faster' : 'slower';
}
