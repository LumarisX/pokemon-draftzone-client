import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { GuardsUnsavedChanges } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SaveBarComponent } from '@pdz/shared/feedback/save-bar/save-bar.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { TabNavLinkComponent } from '@pdz/shared/layout/tab-nav/tab-nav-link.component';
import { TabNavComponent } from '@pdz/shared/layout/tab-nav/tab-nav.component';
import { DiscordSettingsComponent } from './sections/discord-settings.component';
import { DraftSettingsComponent } from './sections/draft-settings.component';
import { GeneralSettingsComponent } from './sections/general-settings.component';
import { ManageSettingsComponent } from './sections/manage-settings.component';
import { SeasonSettingsComponent } from './sections/season-settings.component';
import {
  SETTINGS_PAGES,
  SettingsPageId,
  pageForAnchor,
  pageForKey,
  pageForNode,
  pageForPoolKey,
} from './sections/settings-pages';
import { SETTINGS_READ_ONLY } from './sections/settings-read-only.token';
import { SignupSettingsComponent } from './sections/signup-settings.component';
import { SettingsLockComponent } from './settings-lock.component';
import { TournamentSettingsStore } from './tournament-settings.store';

@Component({
  selector: 'pdz-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    DiscordSettingsComponent,
    DraftSettingsComponent,
    EmptyStateComponent,
    FormsModule,
    GeneralSettingsComponent,
    IconComponent,
    InputDirective,
    ManageSettingsComponent,
    PageComponent,
    PageHeaderComponent,
    RouterLink,
    SaveBarComponent,
    SeasonSettingsComponent,
    SettingsLockComponent,
    SignupSettingsComponent,
    SkeletonLayoutComponent,
    TabNavComponent,
    TabNavLinkComponent,
  ],
  providers: [
    {
      provide: SETTINGS_READ_ONLY,
      useFactory: () => inject(TournamentSettingsStore).readOnly,
    },
  ],
  templateUrl: './settings-page.component.html',
  styleUrl: './settings-page.component.scss',
})
export class SettingsPageComponent implements GuardsUnsavedChanges {
  protected readonly store = inject(TournamentSettingsStore);
  private readonly dialog = inject(DialogService);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private readonly league = inject(LeagueZoneService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly main = viewChild<ElementRef<HTMLElement>>('main');
  private readonly nav = viewChild('nav', {
    read: ElementRef<HTMLElement>,
  });
  private deleted = false;

  protected readonly pages = SETTINGS_PAGES;
  protected readonly page = computed(() => pageForAnchor(this.fragment()));
  protected readonly deleting = signal(false);

  protected readonly unsaved = computed<ReadonlySet<SettingsPageId>>(
    () =>
      new Set([
        ...this.store.dirtyKeys().map(pageForKey),
        ...this.store.sharedDirtyKeys().map(pageForPoolKey),
        ...this.store
          .pools()
          .flatMap(({ id }) => this.store.changedPoolKeys(id))
          .map(pageForPoolKey),
      ]),
  );

  protected readonly problems = computed<ReadonlySet<SettingsPageId>>(
    () => new Set(this.store.errors().map(({ nodeId }) => pageForNode(nodeId))),
  );

  protected readonly problemText = computed(() => {
    const elsewhere = SETTINGS_PAGES.filter(
      ({ id }) => id !== this.page() && this.problems().has(id),
    );
    return elsewhere.length
      ? `Fix the problem in ${elsewhere.map(({ label }) => label).join(' and ')} first.`
      : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.store.relock());
    effect(() => {
      const target = this.fragment();
      if (this.store.loading() || !target) return;
      setTimeout(() => {
        const main = this.main()?.nativeElement;
        (document.getElementById(target) ?? main)?.scrollIntoView({
          block: 'start',
          behavior: 'auto',
        });
        this.nav()
          ?.nativeElement.querySelector('[aria-current]')
          ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    });
  }

  protected save(): void {
    this.store.saveSettings().subscribe({ error: () => undefined });
  }

  protected revert(): void {
    this.store.revertSettings();
  }

  protected async deleteTournament(): Promise<void> {
    const name = this.store.saved().name;
    const confirmed = await this.dialog.confirm(`Delete ${name}?`, {
      message: 'Its sign-ups, pools and settings are deleted for good.',
      confirmLabel: 'Delete Tournament',
      confirmColor: 'danger',
      confirmPhrase: name,
    });
    const leagueSlug = this.league.leagueSlug();
    const tournamentSlug = this.league.tournamentSlug();
    if (!confirmed || !leagueSlug || !tournamentSlug) return;
    this.deleting.set(true);
    this.league.deleteTournament(leagueSlug, tournamentSlug).subscribe({
      next: () => {
        this.deleted = true;
        this.router.navigate(['/', LEAGUE_ZONE_PATH, leagueSlug]);
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.error(
          apiErrorMessage(err, 'Could not delete the tournament.'),
        );
      },
    });
  }

  async canDeactivate(): Promise<boolean> {
    if (this.deleted || !this.store.settingsDirtyCount()) return true;
    const leave = await this.dialog.confirm('Leave without saving?', {
      message: 'Your changes to these settings will be lost.',
      confirmLabel: 'Discard Changes',
      confirmColor: 'danger',
    });
    if (leave) this.store.revertSettings();
    return leave;
  }
}
