import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TierListService } from '../tier-list.service';

@Injectable({ providedIn: 'root' })
export class TierListCopyService {
  private readonly tierLists = inject(TierListService);
  private readonly toasts = inject(ToastService);

  async copy(list: { slug: string; name: string }): Promise<{ slug: string } | null> {
    try {
      const created = await firstValueFrom(
        this.tierLists.fork(list.slug, { name: `${list.name} (copy)` }),
      );
      return { slug: created.slug };
    } catch (err) {
      this.toasts.error(apiErrorMessage(err, 'Could not copy that tier list.'));
      return null;
    }
  }
}
