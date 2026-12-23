import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import {
  SettingsValue,
  TIEBREAKER_OPTIONS,
  Tiebreaker,
  defaultTiebreakers,
} from '../settings-schema';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { LockButtonComponent } from './lock-button.component';
import { SettingRowComponent } from './setting-row.component';
import { MatchPoints, movePoints, tiebreakerOption } from './settings-model';

@Component({
  selector: 'pdz-season-settings',
  imports: [
    ButtonComponent,
    CardComponent,
    DisclosureComponent,
    FormsModule,
    InputDirective,
    LockButtonComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    NgTemplateOutlet,
    RouterLink,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SettingRowComponent,
    SlideToggleComponent,
  ],
  templateUrl: './season-settings.component.html',
  styleUrl: './settings-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeasonSettingsComponent {
  protected readonly store = inject(TournamentSettingsStore);

  protected readonly value = this.store.draft;
  protected readonly hasTierList = computed(
    () => this.store.artifacts().tierList.name !== null,
  );

  protected readonly playedElsewhere = computed(() =>
    this.value().platforms.some((platform) => platform !== 'showdown'),
  );

  private readonly tiebreakersSet = computed(
    () =>
      this.store.tiebreakersCustomized() ||
      this.store.dirtyKeys().includes('tiebreakers'),
  );
  private readonly order = computed(() =>
    this.tiebreakersSet()
      ? this.value().tiebreakers
      : defaultTiebreakers(this.value().diffMode),
  );
  protected readonly tiebreakers = computed(() =>
    this.order().map(tiebreakerOption),
  );
  protected readonly unusedTiebreakers = computed(() =>
    TIEBREAKER_OPTIONS.filter(({ value }) => !this.order().includes(value)),
  );
  protected readonly tiebreakerText = computed(() =>
    this.tiebreakers()
      .map(({ label }) => label)
      .join(', then '),
  );

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K],
  ): void {
    this.store.write(key, value);
  }

  protected count(value: string | number | null): number {
    return Math.max(0, Math.floor(Number(value) || 0));
  }

  protected setPoints(key: keyof MatchPoints, event: Event): void {
    const field = event.target as HTMLInputElement;
    const points = movePoints(this.value(), key, this.count(field.value));
    this.set('pointsWin', points.pointsWin);
    this.set('pointsDraw', points.pointsDraw);
    this.set('pointsLoss', points.pointsLoss);
    field.value = String(points[key]);
  }

  protected moveTiebreaker(index: number, step: -1 | 1): void {
    const order = [...this.order()];
    order.splice(index + step, 0, ...order.splice(index, 1));
    this.set('tiebreakers', order);
  }

  protected addTiebreaker(tiebreaker: Tiebreaker): void {
    this.set('tiebreakers', [...this.order(), tiebreaker]);
  }

  protected removeTiebreaker(tiebreaker: Tiebreaker): void {
    this.set(
      'tiebreakers',
      this.order().filter((value) => value !== tiebreaker),
    );
  }
}
