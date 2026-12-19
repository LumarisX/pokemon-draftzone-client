import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { LeagueTier, TierPokemon } from '@pdz/features/tier-lists/tier-list.model';
import { matchesSearchText } from '@pdz/features/tier-lists/tier-list/tier-list.utils';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';

const LONG_PRESS_MS = 450;
const LONG_PRESS_SLOP = 10;

@Component({
  selector: 'pdz-tier-touch-board',
  imports: [
    NgTemplateOutlet,
    ButtonComponent,
    IconComponent,
    SpriteComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
  ],
  templateUrl: './tier-touch-board.component.html',
  styleUrl: './tier-touch-board.component.scss',
})
export class TierTouchBoardComponent implements OnDestroy {
  readonly tiers = input.required<LeagueTier[]>();
  readonly untiered = input<LeagueTier>();
  readonly banned = input<LeagueTier>();
  readonly banCount = input(0);
  readonly selected = input.required<ReadonlySet<string>>();
  readonly flashed = input.required<ReadonlySet<string>>();
  readonly search = input('');
  readonly canUndo = input(false);
  readonly canRedo = input(false);
  readonly spriteFor = input<(pokemon: TierPokemon) => TierPokemon>(
    (pokemon) => pokemon,
  );

  readonly toggled = output<{ pokemon: TierPokemon; tier: LeagueTier }>();
  readonly selectMany = output<string[]>();
  readonly cleared = output<void>();
  readonly placed = output<LeagueTier>();
  readonly details = output<TierPokemon>();
  readonly undo = output<void>();
  readonly redo = output<void>();
  readonly addTier = output<'start' | 'end'>();
  readonly editTier = output<LeagueTier>();
  readonly moveTier = output<{ from: number; to: number }>();
  readonly editBans = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private press?: {
    x: number;
    y: number;
    timer: ReturnType<typeof setTimeout>;
  };
  private longPressed = false;

  constructor() {
    effect(() => {
      if (this.search()) untracked(() => this.revealFirstMatch());
    });
  }

  ngOnDestroy(): void {
    this.cancelPress();
  }

  protected visible(group: LeagueTier): TierPokemon[] {
    if (!this.search()) return group.pokemon;
    return group.pokemon.filter((pokemon) =>
      matchesSearchText(pokemon, this.search()),
    );
  }

  protected groups(): LeagueTier[] {
    return [...this.tiers(), this.untiered(), this.banned()].filter(
      (group): group is LeagueTier => !!group,
    );
  }

  protected selection(): TierPokemon[] {
    const selected = this.selected();
    if (!selected.size) return [];
    return this.groups().flatMap((group) =>
      group.pokemon.filter((pokemon) => selected.has(pokemon.id)),
    );
  }

  protected canPlace(group: LeagueTier, selection: TierPokemon[]): boolean {
    return selection.some((pokemon) => !group.pokemon.includes(pokemon));
  }

  protected noMatches(): boolean {
    return (
      !!this.search() &&
      this.groups().every((group) => !this.visible(group).length)
    );
  }

  protected selectAll(group: LeagueTier): void {
    this.selectMany.emit(this.visible(group).map((pokemon) => pokemon.id));
  }

  protected onListTap(event: Event, group: LeagueTier): void {
    if (event.target !== event.currentTarget) return;
    if (this.canPlace(group, this.selection())) this.placed.emit(group);
  }

  protected onPressStart(event: PointerEvent, pokemon: TierPokemon): void {
    this.cancelPress();
    this.longPressed = false;
    if (event.button !== 0) return;
    this.press = {
      x: event.clientX,
      y: event.clientY,
      timer: setTimeout(() => {
        this.press = undefined;
        this.longPressed = true;
        this.details.emit(pokemon);
      }, LONG_PRESS_MS),
    };
  }

  protected onPressMove(event: PointerEvent): void {
    if (!this.press) return;
    const distance = Math.hypot(
      event.clientX - this.press.x,
      event.clientY - this.press.y,
    );
    if (distance > LONG_PRESS_SLOP) this.cancelPress();
  }

  protected cancelPress(): void {
    if (this.press) clearTimeout(this.press.timer);
    this.press = undefined;
  }

  protected onTap(pokemon: TierPokemon, tier: LeagueTier): void {
    if (this.longPressed) {
      this.longPressed = false;
      return;
    }
    this.toggled.emit({ pokemon, tier });
  }

  private revealFirstMatch(): void {
    const index = this.tiers().findIndex((tier) => this.visible(tier).length);
    const strip = this.host.nativeElement.querySelector('.tiers');
    const column = strip?.querySelectorAll('.tier')[index];
    if (!strip || !column) return;
    const bounds = strip.getBoundingClientRect();
    const { left, right } = column.getBoundingClientRect();
    if (left < bounds.left) strip.scrollLeft += left - bounds.left;
    else if (right > bounds.right) strip.scrollLeft += right - bounds.right;
  }
}
