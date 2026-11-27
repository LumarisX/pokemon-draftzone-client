import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { PokemonSearchCoreComponent } from './pokemon-search-core/pokemon-search-core.component';
import { SavedSearch } from './save-searches.service';
import { SavedSearchesDialogComponent } from './saved-searches-dialog/saved-searches-dialog.component';

@Component({
  selector: 'pdz-pokemon-search',
  templateUrl: './pokemon-search.component.html',
  styleUrl: './pokemon-search.component.scss',
  imports: [
    PokemonSearchCoreComponent,
    PageComponent,
    PageHeaderComponent,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PokemonSearchComponent {
  private readonly router = inject(Router);
  private readonly dialogs = inject(DialogService);

  openSavedSearches(): void {
    this.dialogs
      .open<SavedSearchesDialogComponent, SavedSearch>(
        SavedSearchesDialogComponent,
        { heading: 'Saved Searches', size: 'md' },
      )
      .closed.then((search) => {
        if (!search) return;
        const url = new URL(search.href);
        this.router.navigateByUrl(url.pathname + url.search);
      });
  }
}
