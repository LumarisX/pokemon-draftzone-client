import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PLATFORMS,
  PrizeShare,
  SettingsValue,
  TournamentVisibility,
  canAdvertise,
} from '../settings-schema';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { LogoFieldComponent } from '@pdz/features/league-zone/logo-field/logo-field.component';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { TournamentInviteRowComponent } from './invite-link-row.component';
import { SettingRowComponent } from './setting-row.component';
import { addPrize, ordinal, removePrize } from './settings-model';

@Component({
  selector: 'pdz-general-settings',
  imports: [
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChoiceCardComponent,
    ChoiceCardsComponent,
    ChoiceDirective,
    FormsModule,
    InputDirective,
    TournamentInviteRowComponent,
    LogoFieldComponent,
    SectionComponent,
    SettingRowComponent,
    SlideToggleComponent,
  ],
  templateUrl: './general-settings.component.html',
  styleUrl: './settings-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GeneralSettingsComponent {
  protected readonly store = inject(TournamentSettingsStore);

  protected readonly platforms = PLATFORMS;
  protected readonly ordinal = ordinal;
  protected readonly value = this.store.draft;
  protected readonly nameError = computed(() =>
    this.store.errorFor('general.name'),
  );
  protected readonly prizeError = computed(() =>
    this.store.errorFor('general.prizes'),
  );
  protected readonly canAdvertise = computed(() => canAdvertise(this.value()));

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K],
  ): void {
    this.store.write(key, value);
  }

  protected setVisibility(visibility: TournamentVisibility | null): void {
    if (visibility) this.set('visibility', visibility);
  }

  protected setPlatform(platform: string, on: boolean): void {
    const chosen = this.value().platforms;
    this.set(
      'platforms',
      PLATFORMS.map((option) => option.value).filter((value) =>
        value === platform ? on : chosen.includes(value),
      ),
    );
  }

  protected setPrizes(on: boolean): void {
    this.set('prizeSplit', on ? addPrize([]) : []);
  }

  protected addPrize(): void {
    this.set('prizeSplit', addPrize(this.value().prizeSplit));
  }

  protected removePrize(share: PrizeShare): void {
    this.set('prizeSplit', removePrize(this.value().prizeSplit, share.place));
  }

  protected setPercent(place: number, event: Event): void {
    const field = event.target as HTMLInputElement;
    const percent = Math.min(100, Math.max(0, Number(field.value) || 0));
    this.set(
      'prizeSplit',
      this.value().prizeSplit.map((share) =>
        share.place === place ? { ...share, percent } : share,
      ),
    );
    field.value = String(percent);
  }
}
