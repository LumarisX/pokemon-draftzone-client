import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TierListService } from '../tier-list.service';
import {
  CopiedTierList,
  CopyTierListData,
  CopyTierListDialogComponent,
} from './copy-tier-list-dialog.component';
import { TierListOwnersService } from './tier-list-owners.service';

@Injectable({ providedIn: 'root' })
export class TierListCopyService {
  private readonly tierLists = inject(TierListService);
  private readonly owners = inject(TierListOwnersService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);

  async copy(list: { slug: string; name: string }): Promise<CopiedTierList | null> {
    const name = `${list.name} (copy)`;
    const leagues = await firstValueFrom(this.owners.leagues());

    if (!leagues.length) {
      try {
        const created = await firstValueFrom(this.tierLists.fork(list.slug, { name }));
        return { slug: created.slug, league: undefined };
      } catch (err) {
        this.toasts.error(apiErrorMessage(err, 'Could not copy that tier list.'));
        return null;
      }
    }

    const copied = await this.dialogs.open<
      CopyTierListDialogComponent,
      CopiedTierList,
      CopyTierListData
    >(CopyTierListDialogComponent, {
      heading: 'Copy Tier List',
      subheading: list.name,
      size: 'sm',
      data: {
        name,
        leagues,
        submitLabel: 'Make a Copy',
        failure: 'Could not copy that tier list.',
        save: (copyName, league) =>
          this.tierLists.fork(list.slug, { name: copyName, ...(league && { league }) }),
      },
    }).closed;
    return copied ?? null;
  }
}
