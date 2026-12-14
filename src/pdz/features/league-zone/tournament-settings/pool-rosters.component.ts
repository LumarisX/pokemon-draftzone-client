import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  DropReasonDialogComponent,
  DropReasonDialogData,
  DropReasonDialogResult,
} from '@pdz/features/league-zone/dialogs/drop-reason-dialog/drop-reason-dialog.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import {
  SignUpValue,
  draftNotStarted,
  poolClosedToNewTeams,
} from './settings-schema';
import { SignUpActionsService } from './signup-actions.service';
import { SignUpRowComponent } from './signup-row.component';
import { TournamentSettingsStore } from './tournament-settings.store';

type Roster = {
  id: string;
  name: string;
  status: string | null;
  closed: boolean;
  entries: SignUpValue[];
};

@Component({
  selector: 'pdz-pool-rosters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    ChipComponent,
    EmptyStateComponent,
    IconComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    NgTemplateOutlet,
    SignUpRowComponent,
  ],
  templateUrl: './pool-rosters.component.html',
  styleUrl: './pool-rosters.component.scss',
})
export class PoolRostersComponent {
  protected readonly store = inject(TournamentSettingsStore);
  protected readonly actions = inject(SignUpActionsService);
  private readonly dialogs = inject(DialogService);

  private readonly seated = computed(() =>
    this.store
      .signUps()
      .filter((entry) => entry.status === 'approved' && !entry.departed),
  );

  protected readonly rosters = computed<Roster[]>(() => {
    const pools = this.store.pools();
    const seated = this.seated();
    const byId = new Map(
      seated.flatMap((entry) => (entry.id ? [[entry.id, entry] as const] : [])),
    );

    if (!pools.length) {
      return [
        {
          id: '',
          name: 'Teams',
          status: null,
          closed: false,
          entries: seated.filter((entry) => entry.teamId || entry.seat),
        },
      ];
    }

    return pools.map((pool) => ({
      id: pool.slug,
      name: pool.name,
      status: draftNotStarted(pool.status)
        ? null
        : pool.status === 'COMPLETED'
          ? 'Drafted'
          : 'Drafting',
      closed: poolClosedToNewTeams(pool),
      entries: [
        ...pool.teams.flatMap((id) => {
          const entry = byId.get(id);
          return entry ? [entry] : [];
        }),
        ...seated.filter(
          (entry) => !entry.teamId && entry.seat?.pool === pool.slug,
        ),
      ],
    }));
  });

  protected readonly unplaced = computed(() => {
    const pools = this.store.pools();
    if (!pools.length) return [];
    const placed = new Set(pools.flatMap((pool) => pool.teams));
    const slugs = new Set(pools.map((pool) => pool.slug));
    return this.seated().filter((entry) =>
      entry.teamId
        ? !entry.id || !placed.has(entry.id)
        : !!entry.seat && !slugs.has(entry.seat.pool ?? ''),
    );
  });

  protected async drop(entry: SignUpValue): Promise<void> {
    const result = await this.dialogs.open<
      DropReasonDialogComponent,
      DropReasonDialogResult,
      DropReasonDialogData
    >(DropReasonDialogComponent, {
      heading: `Drop ${entry.teamName}?`,
      size: 'sm',
      data: {
        message: 'Their unplayed matches stay for you to settle.',
        confirmLabel: 'Drop Team',
        cancelLabel: 'Cancel',
      },
    }).closed;
    if (!result) return;
    this.store.setSignUpStatus(entry.applicationId, 'dropped', result.reason);
  }
}
