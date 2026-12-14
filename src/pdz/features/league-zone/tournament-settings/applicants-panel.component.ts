import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import {
  SignUpValue,
  poolClosedToNewTeams,
  signUpSeatChoices,
} from './settings-schema';
import { SignUpActionsService } from './signup-actions.service';
import { SignUpRowComponent } from './signup-row.component';
import { TournamentSettingsStore } from './tournament-settings.store';

type Seat = { key: string; label: string; disabled: boolean };

@Component({
  selector: 'pdz-applicants-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChoiceDirective,
    DisclosureComponent,
    EmptyStateComponent,
    IconComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    NgTemplateOutlet,
    SignUpRowComponent,
  ],
  templateUrl: './applicants-panel.component.html',
  styleUrl: './applicants-panel.component.scss',
})
export class ApplicantsPanelComponent {
  protected readonly store = inject(TournamentSettingsStore);
  protected readonly actions = inject(SignUpActionsService);
  private readonly toast = inject(ToastService);

  protected readonly selected = signal<ReadonlySet<string>>(new Set());

  protected readonly seats = computed<Seat[]>(() => {
    const pools = this.store.pools();
    if (pools.length <= 1) {
      const [only] = signUpSeatChoices(pools);
      return [{ key: only.key, label: 'Accept', disabled: only.disabled }];
    }
    return signUpSeatChoices(pools).map((choice) => ({
      key: choice.key,
      label: choice.poolName ?? 'Accept',
      disabled: choice.disabled,
    }));
  });

  protected readonly rosterLocked = computed(() => {
    const phase = this.store.phase();
    return phase !== 'setup' && phase !== 'signups';
  });

  protected readonly multiPool = computed(() => this.seats().length > 1);
  protected readonly seatsInline = computed(() => this.seats().length <= 3);

  protected readonly openPools = computed(() =>
    this.store.pools().filter((pool) => !poolClosedToNewTeams(pool)),
  );

  protected readonly pending = computed(() =>
    this.store
      .signUps()
      .filter((entry) => !entry.teamId && entry.status === 'pending'),
  );

  protected readonly waitlist = computed(() =>
    this.store
      .signUps()
      .filter((entry) => !entry.teamId && entry.status === 'waitlisted'),
  );

  protected readonly out = computed(() =>
    this.store
      .signUps()
      .filter(
        (entry) =>
          entry.departed ||
          entry.status === 'denied' ||
          entry.status === 'dropped',
      ),
  );

  protected readonly selectedIds = computed(() => {
    const visible = new Set(
      [...this.pending(), ...this.waitlist()].map(
        (entry) => entry.applicationId,
      ),
    );
    return [...this.selected()].filter((id) => visible.has(id));
  });

  protected readonly canRandomize = computed(
    () =>
      this.openPools().length > 1 &&
      this.selectedIds().length > 1 &&
      this.store.applicantsDirtyCount() === 0 &&
      !this.store.saving(),
  );

  protected isSelected(id: string): boolean {
    return this.selected().has(id);
  }

  protected allSelected(entries: readonly SignUpValue[]): boolean {
    const selected = this.selected();
    return (
      entries.length > 0 &&
      entries.every((entry) => selected.has(entry.applicationId))
    );
  }

  protected toggle(id: string): void {
    this.selected.update((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected toggleAll(entries: readonly SignUpValue[]): void {
    const ids = entries.map((entry) => entry.applicationId);
    this.selected.update((current) => {
      const next = new Set(current);
      const selectAll = !ids.every((id) => next.has(id));
      for (const id of ids) {
        if (selectAll) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  protected clearSelection(): void {
    this.selected.set(new Set());
  }

  protected decide(entry: SignUpValue, key: string): void {
    this.store.setSignUpChoice(entry.applicationId, key);
    if (!this.selected().has(entry.applicationId)) return;
    this.selected.update((current) => {
      const next = new Set(current);
      next.delete(entry.applicationId);
      return next;
    });
  }

  protected decideSelected(key: string): void {
    this.store.setChoiceForAll(this.selectedIds(), key);
    this.clearSelection();
  }

  protected restore(entry: SignUpValue): void {
    this.store.setSignUpStatus(entry.applicationId, 'approved');
  }

  protected randomize(): void {
    this.store
      .seatAtRandom(
        this.selectedIds(),
        this.openPools().map((pool) => pool.slug),
      )
      .subscribe({
        next: () => this.clearSelection(),
        error: (err) =>
          this.toast.error(apiErrorMessage(err, 'Could not place those teams.')),
      });
  }
}
