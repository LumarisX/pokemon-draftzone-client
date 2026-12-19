import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TierListService } from '../tier-list.service';

export type SaveableTierList = { slug: string; saved?: boolean };

@Injectable({ providedIn: 'root' })
export class TierListSaveService {
  private readonly tierLists = inject(TierListService);
  private readonly toasts = inject(ToastService);
  private readonly changed = signal<ReadonlyMap<string, boolean>>(new Map());
  private readonly pending = signal<ReadonlySet<string>>(new Set());

  isSaved(list: SaveableTierList): boolean {
    return this.changed().get(list.slug) ?? !!list.saved;
  }

  isBusy(slug: string): boolean {
    return this.pending().has(slug);
  }

  async toggle(list: SaveableTierList): Promise<boolean> {
    if (this.isBusy(list.slug)) return false;
    const saving = !this.isSaved(list);
    this.pending.update((slugs) => new Set(slugs).add(list.slug));
    try {
      const { saved } = await firstValueFrom(
        saving
          ? this.tierLists.saveForLater(list.slug)
          : this.tierLists.unsave(list.slug),
      );
      this.changed.update((changed) => new Map(changed).set(list.slug, saved));
      return true;
    } catch (err) {
      this.toasts.error(
        apiErrorMessage(
          err,
          saving
            ? 'Could not save that tier list.'
            : 'Could not remove that tier list from Saved.',
        ),
      );
      return false;
    } finally {
      this.pending.update((slugs) => {
        const rest = new Set(slugs);
        rest.delete(list.slug);
        return rest;
      });
    }
  }
}
