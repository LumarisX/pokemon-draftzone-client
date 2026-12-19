import { inject, Injectable, WritableSignal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { toApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  SwapDialogData,
  TierListSwapDialogComponent,
} from '@pdz/features/league-zone/tournament-settings/tier-list-swap-dialog.component';
import {
  TournamentTierListService,
  UsedTierList,
} from '@pdz/features/league-zone/tournament-settings/tournament-tier-list.service';
import { DialogChoice } from '@pdz/shared/dialogs/confirm-dialog/choice-dialog.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { confirmDraftRulesUnlock } from './tier-list-lock';
import { TierListMeta, TierListSharing } from './tier-list.model';

export const TIER_LIST_BEHIND_CODE = 'LR-TIER-012';
export const TIER_LIST_SHARED_CODE = 'LR-TIER-013';

type MetaSignal = WritableSignal<TierListMeta | null>;

export type GateOptions = {
  changesContent: boolean;
  unlocked: boolean;
  onCopied?: (copy: UsedTierList) => void;
  stopAfterUpdate?: boolean;
};

const SHARED_TEXT: Record<TierListSharing, string> = {
  public: 'This list is public, so everyone sees your changes.',
  tournaments: 'Another tournament uses this list too.',
};

@Injectable({ providedIn: 'root' })
export class TierListEditGate {
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly tournamentList = inject(TournamentTierListService);
  private readonly editsOriginal = new Set<string>();

  async save<T>(
    meta: MetaSignal,
    send: (shared: boolean) => Observable<T>,
    options: GateOptions,
  ): Promise<T | null> {
    for (;;) {
      if (!(await this.ready(meta, options))) return null;
      try {
        return await firstValueFrom(send(this.mayEditOriginal(meta())));
      } catch (err) {
        if (!this.flag(meta, err)) throw err;
      }
    }
  }

  async update(meta: MetaSignal, unlocked: boolean): Promise<boolean> {
    const current = meta();
    const tournament = current?.tournament;
    if (!current || !tournament?.latestVersion) return false;
    if (!(await this.useVersion(current, tournament.latestVersion, unlocked)))
      return false;
    meta.set({ ...current, tournament: { ...tournament, behind: false } });
    return true;
  }

  async useVersion(
    list: Pick<TierListMeta, 'slug' | 'locked'>,
    version: number,
    unlocked = false,
  ): Promise<boolean> {
    if (
      list.locked &&
      !unlocked &&
      !(await confirmDraftRulesUnlock(this.dialogs))
    )
      return false;
    const done = await this.dialogs.open<
      TierListSwapDialogComponent,
      boolean,
      SwapDialogData
    >(TierListSwapDialogComponent, {
      heading: `Use Version ${version}?`,
      size: 'lg',
      data: {
        slug: list.slug,
        version,
        replacing: true,
        unlocked: list.locked,
      },
    }).closed;
    return !!done;
  }

  async copyForTournament(): Promise<UsedTierList | null> {
    const confirmed = await this.dialogs.confirm('Make a Copy for This Tournament?', {
      message: 'The tournament switches to the copy. The original stays as it is.',
      confirmLabel: 'Make a Copy',
    });
    if (!confirmed) return null;
    try {
      return await firstValueFrom(this.tournamentList.copy());
    } catch (err) {
      this.toasts.error(apiErrorMessage(err, 'Could not copy the tier list.'));
      return null;
    }
  }

  private async ready(meta: MetaSignal, options: GateOptions): Promise<boolean> {
    const behind = meta()?.tournament;
    if (options.changesContent && behind?.behind) {
      const choice = await this.dialogs.choose('This List Has a Newer Version', {
        message: `${behind.name} uses version ${meta()!.version}. Update to version ${behind.latestVersion}, or make a copy to keep your own.`,
        choices: [
          { value: 'cancel', label: 'Cancel' },
          { value: 'copy', label: 'Make a Copy' },
          {
            value: 'update',
            label: 'Update to Latest',
            color: 'primary',
            variant: 'filled',
          },
        ],
      });
      if (choice === 'copy') {
        await this.switchToCopy(meta, options);
        return true;
      }
      if (choice !== 'update') return false;
      if (!(await this.update(meta, options.unlocked))) return false;
      if (options.stopAfterUpdate) return false;
    }

    const current = meta();
    const tournament = current?.tournament;
    if (!current || !tournament?.shared || this.mayEditOriginal(current)) return true;

    const copyable =
      tournament.behind || (tournament.latestVersion ?? 0) <= current.version;
    const copyChoice: DialogChoice<'copy'> = {
      value: 'copy',
      label: 'Make a Copy',
      color: 'primary',
      variant: 'filled',
    };
    const choice = await this.dialogs.choose<'cancel' | 'edit' | 'copy'>(
      'Change the Original List?',
      {
        message: copyable
          ? `${SHARED_TEXT[tournament.shared]} A copy changes only this tournament.`
          : SHARED_TEXT[tournament.shared],
        choices: [
          { value: 'cancel', label: 'Cancel' },
          { value: 'edit', label: 'Edit the List' },
          ...(copyable ? [copyChoice] : []),
        ],
      },
    );
    if (choice === 'copy') {
      await this.switchToCopy(meta, options);
      return true;
    }
    if (choice !== 'edit') return false;
    this.editsOriginal.add(this.key(current));
    return true;
  }

  private async switchToCopy(meta: MetaSignal, options: GateOptions): Promise<void> {
    const current = meta()!;
    const copy = await firstValueFrom(this.tournamentList.copy(current.version));
    meta.set({
      ...current,
      slug: copy.slug,
      version: copy.version,
      access: 'manage',
      visibility: 'private',
      official: false,
      featured: false,
      tournament: {
        ...current.tournament!,
        latestVersion: copy.version,
        behind: false,
        shared: null,
      },
    });
    options.onCopied?.(copy);
  }

  private flag(meta: MetaSignal, err: unknown): boolean {
    const current = meta();
    const error = toApiError(err);
    if (!current?.tournament || !error) return false;

    if (error.code === TIER_LIST_BEHIND_CODE) {
      const latest = error.details?.['latestVersion'];
      meta.set({
        ...current,
        tournament: {
          ...current.tournament,
          behind: true,
          latestVersion:
            typeof latest === 'number' ? latest : current.tournament.latestVersion,
        },
      });
      return true;
    }
    if (error.code === TIER_LIST_SHARED_CODE) {
      this.editsOriginal.delete(this.key(current));
      meta.set({
        ...current,
        tournament: {
          ...current.tournament,
          shared:
            error.details?.['shared'] === 'tournaments' ? 'tournaments' : 'public',
        },
      });
      return true;
    }
    return false;
  }

  private mayEditOriginal(meta: TierListMeta | null): boolean {
    return !!meta?.tournament && this.editsOriginal.has(this.key(meta));
  }

  private key(meta: TierListMeta): string {
    const { leagueSlug, tournamentSlug } = meta.tournament!;
    return `${leagueSlug}/${tournamentSlug}/${meta.slug}`;
  }
}
