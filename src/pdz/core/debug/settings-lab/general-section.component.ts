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
  reconcileSettings,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { LabSettingsStore } from './lab-settings.store';
import { InviteLinkRowComponent } from './invite-link-row.component';
import { SettingRowComponent } from '@pdz/features/league-zone/tournament-settings/sections/setting-row.component';
import {
  addPrize,
  changedKeys,
  generalErrors,
  ordinal,
  removePrize,
} from './settings-lab.model';

@Component({
  selector: 'pdz-general-section',
  imports: [
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChoiceCardComponent,
    ChoiceCardsComponent,
    ChoiceDirective,
    FormsModule,
    InputDirective,
    InviteLinkRowComponent,
    SectionComponent,
    SettingRowComponent,
    SlideToggleComponent,
    TeamLogoComponent,
  ],
  templateUrl: './general-section.component.html',
  styleUrl: './lab-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GeneralSectionComponent {
  private readonly store = inject(LabSettingsStore);

  protected readonly platforms = PLATFORMS;
  protected readonly ordinal = ordinal;
  protected readonly value = this.store.draft;
  protected readonly errors = computed(() => generalErrors(this.value()));
  protected readonly canAdvertise = computed(() => canAdvertise(this.value()));

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K],
  ): void {
    this.store.write(key, value);
  }

  protected setVisibility(visibility: TournamentVisibility | null): void {
    if (!visibility) return;
    const now = this.value();
    const next = reconcileSettings({ ...now, visibility });
    for (const key of changedKeys(now, next)) this.store.write(key, next[key]);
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

  protected pickLogo(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => this.set('logo', reader.result as string);
    reader.readAsDataURL(file);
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
