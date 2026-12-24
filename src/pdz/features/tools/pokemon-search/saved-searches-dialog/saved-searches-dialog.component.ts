import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { filterLabel } from '../filter-label';
import { SearchFilter } from '../pokemon-search.types';
import { SavedSearch, SaveSearchesServices } from '../save-searches.service';

type SavedRow = {
  search: SavedSearch;
  summary: string;
  meta: string;
};

@Component({
  selector: 'pdz-saved-searches-dialog',
  imports: [ButtonComponent, EmptyStateComponent, IconComponent],
  templateUrl: './saved-searches-dialog.component.html',
  styleUrl: './saved-searches-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SavedSearchesDialogComponent {
  private readonly ref = inject<DialogRef<SavedSearch>>(DialogRef);
  private readonly bookmarks = inject(SaveSearchesServices);

  private readonly rulesets = inject(RulesetLabels);
  private readonly searches = signal(this.load());

  readonly rows = computed(() =>
    this.searches().map((search) =>
      toRow(search, (id) => this.rulesets.label(id)),
    ),
  );

  open(row: SavedRow): void {
    this.ref.close(row.search);
  }

  remove(row: SavedRow): void {
    this.bookmarks.remove(row.search.params);
    this.searches.set(this.load());
  }

  private load(): SavedSearch[] {
    return this.bookmarks.getSavedSearches().slice().reverse();
  }
}

function toRow(
  search: SavedSearch,
  rulesetLabel: (id: string | null) => string,
): SavedRow {
  const params = new URLSearchParams(search.params);
  const q = params.get('q');
  const parts = [
    ...(q ? [`“${q}”`] : []),
    ...savedFilters(params.get('query')).map(filterLabel),
  ];
  const date = new Date(search.savedAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return {
    search,
    summary: parts.length ? parts.join(' · ') : 'Everything',
    meta: [rulesetLabel(params.get('ruleset')), date].filter(Boolean).join(' · '),
  };
}

function savedFilters(query: string | null): SearchFilter[] {
  if (!query) return [];
  try {
    return (JSON.parse(query) as { searches?: SearchFilter[] }).searches ?? [];
  } catch {
    return [];
  }
}
