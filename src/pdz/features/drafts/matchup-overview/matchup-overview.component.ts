import { Clipboard } from '@angular/cdk/clipboard';
import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { LEAGUE_ZONE_PATH, SHARED_MATCHUP_PATH } from '@pdz/core/route-paths';
import {
  canCopyImage,
  copyImage,
  downloadBlob,
  fileName,
} from '@pdz/core/utils/canvas-image';
import { safeStorage } from '@pdz/core/utils/storage';
import { DRAFT_AREA } from '@pdz/features/drafts/draft-area';
import { ErrorService } from '@pdz/layout/error/error.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonComponent } from '@pdz/shared/data/skeleton/skeleton.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { CountdownComponent } from '@pdz/shared/time/countdown/countdown.component';
import { combineLatest } from 'rxjs';
import { MatchupData, Summary } from './matchup-interface';
import { DRAFT_MATCHUP_PAGE, MatchupPageConfig } from './matchup-page.config';
import {
  matchupIdFrom,
  MatchupNotesTarget,
  MatchupService,
} from './matchup.service';
import { buildMatchupImage, MatchupImageService } from './matchup-image';
import { MatchupBreakdownComponent } from './matchup/matchup-breakdown.component';
import { TeamReferenceComponent } from '@pdz/features/teambuilder/ui/team-reference.component';
import { MatchupNotesComponent } from './notes/matchup-notes.component';
import { PanelResizerComponent } from './panel-resizer.component';
import {
  DraftMatchActionsService,
  DraftMatchRef,
} from '@pdz/features/drafts/draft-overview/draft-match-actions.service';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { RulesetLabelPipe } from '@pdz/shared/pipes/ruleset-label.pipe';
import { RouterLink } from '@angular/router';

type PanelTool = 'sets' | 'notes';

const PANEL_WIDTH_KEY = 'pdz.matchup-panel-width';
const DEFAULT_PANEL_PERCENT = 36;

@Component({
  selector: 'pdz-matchup-overview',
  templateUrl: 'matchup-overview.component.html',
  styleUrls: ['./matchup-overview.component.scss'],
  imports: [
    ButtonComponent,
    CountdownComponent,
    IconComponent,
    MatchupBreakdownComponent,
    MatchupNotesComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    PageComponent,
    RouterLink,
    PageHeaderComponent,
    PanelResizerComponent,
    RulesetLabelPipe,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonComponent,
    SpriteComponent,
    TeamReferenceComponent,
  ],
})
export class MatchupOverviewComponent implements OnInit {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private matchupService = inject(MatchupService);
  private errorService = inject(ErrorService);
  private meta = inject(Meta);
  private matchActions = inject(DraftMatchActionsService);
  private clipboard = inject(Clipboard);
  private toasts = inject(ToastService);
  private images = inject(MatchupImageService);
  private rulesets = inject(RulesetLabels);

  protected readonly sharing = signal(false);
  protected readonly canCopy = canCopyImage();

  readonly skeletonWidgets = ['14rem', '10rem', '18rem', '12rem'];

  config: MatchupPageConfig = DRAFT_MATCHUP_PAGE;
  matchupData?: MatchupData;
  matchupId!: string;
  shareUrl?: string;
  tournamentId?: string;
  private readonly area = inject(DRAFT_AREA);
  backLink: unknown[] = this.area.home;

  protected readonly notesPanel = viewChild(MatchupNotesComponent);
  protected readonly setsPanel = viewChild<TeamReferenceComponent>('sets');
  protected readonly pickedFoe = signal<{ id: string } | null>(null);

  panelTool: PanelTool | null = null;
  shownTool: PanelTool = 'sets';
  setsOpened = false;
  panelPercent =
    safeStorage.getJson<number>(PANEL_WIDTH_KEY) || DEFAULT_PANEL_PERCENT;

  notesTarget: MatchupNotesTarget | null = null;

  get notesEnabled(): boolean {
    return (
      this.config.notes &&
      this.notesTarget !== null &&
      this.matchupData?.canEditNotes === true
    );
  }

  get panelEnabled(): boolean {
    return this.config.teambuilder || this.notesEnabled;
  }

  openTool(tool: PanelTool): void {
    const wasOpen = this.panelTool !== null;
    this.switchTool(tool);
    if (!wasOpen) this.focusAfterRender('.matchup__sheet');
  }

  switchTool(tool: PanelTool): void {
    this.panelTool = tool;
    this.shownTool = tool;
    if (tool === 'sets') this.setsOpened = true;
  }

  showFoe(id: string): void {
    this.pickedFoe.set({ id });
    this.openTool('sets');
  }

  closePanel(): void {
    const tool = this.panelTool;
    this.panelTool = null;
    this.focusAfterRender(`[data-tool="${tool}"]`);
  }

  resizePanel(percent: number | null): void {
    this.panelPercent = percent ?? DEFAULT_PANEL_PERCENT;
    if (percent === null) safeStorage.remove(PANEL_WIDTH_KEY);
    else safeStorage.setJson(PANEL_WIDTH_KEY, percent);
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>(selector)
          ?.focus({ preventScroll: true }),
      { injector: this.injector },
    );
  }

  versusCount(): number {
    const sizes = (this.matchupData?.summary ?? []).map(
      (side) => side.team.length,
    );
    return Math.max(1, ...sizes);
  }

  pageTitle(): string {
    return this.matchupData?.details.stage?.trim() || 'Matchup';
  }

  matchupTitle(): string {
    const [team1, team2] = this.matchupData?.summary ?? [];
    return team1 && team2 ? `${team1.teamName} vs ${team2.teamName}` : '';
  }

  scheduledLabel(): string | null {
    const raw = this.matchupData?.details.scheduledDate;
    if (!raw) return null;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  ngOnInit(): void {
    combineLatest([this.route.data, this.route.params]).subscribe(
      ([data, params]) => {
        this.config = (data['matchup'] as MatchupPageConfig) ?? this.config;
        this.matchupId = matchupIdFrom(this.config.source, params);
        this.tournamentId = params['teamId'];
        this.shareUrl = this.resolveShareUrl(params);
        this.notesTarget = this.resolveNotesTarget(params);
        this.backLink = this.resolveBackLink(params);
        this.load(params);
      },
    );
  }

  private resolveShareUrl(params: Params): string {
    const origin = window.location.origin;
    if (this.config.source === 'league') {
      return `${origin}/${LEAGUE_ZONE_PATH}/${params['leagueSlug']}/tournaments/${params['tournamentSlug']}/matchups/${this.matchupId}`;
    }
    return `${origin}/${SHARED_MATCHUP_PATH}/${this.matchupId}`;
  }

  private resolveNotesTarget(params: Params): MatchupNotesTarget | null {
    switch (this.config.source) {
      case 'league':
        return {
          source: 'league',
          leagueSlug: params['leagueSlug'],
          tournamentSlug: params['tournamentSlug'],
          matchupSlug: this.matchupId,
        };
      case 'draft':
        return { source: 'draft', matchupId: this.matchupId };
      default:
        return null;
    }
  }

  private resolveBackLink(params: Params): unknown[] {
    if (this.config.source === 'league') {
      return [
        '/' + LEAGUE_ZONE_PATH,
        params['leagueSlug'],
        'tournaments',
        params['tournamentSlug'],
        'matchups',
        this.matchupId,
      ];
    }
    return this.tournamentId
      ? [...this.area.root, this.tournamentId]
      : this.area.home;
  }

  get manageable(): boolean {
    return (
      this.config.manage === true &&
      this.config.source === 'draft' &&
      !!this.tournamentId
    );
  }

  draftLink(...segments: string[]): unknown[] {
    return [...this.area.root, this.tournamentId, ...segments];
  }

  private matchRef(): DraftMatchRef {
    const [, opponent] = this.matchupData?.summary ?? [];
    return {
      id: this.matchupId,
      stage: this.matchupData?.details.stage ?? '',
      opponentName: opponent ? `${opponent.teamName}` : 'your opponent',
      scheduledDate: this.matchupData?.details.scheduledDate,
    };
  }

  async setMatchTime(): Promise<void> {
    if (!this.tournamentId) return;
    const saved = await this.matchActions.setMatchTime(
      this.tournamentId,
      this.matchRef(),
    );
    if (saved && this.matchupData) {
      this.matchupData.details.scheduledDate = saved.scheduledDate;
    }
  }

  async deleteMatch(): Promise<void> {
    if (!this.tournamentId) return;
    const deleted = await this.matchActions.remove(
      this.tournamentId,
      this.matchRef(),
    );
    if (deleted) this.router.navigate(this.backLink);
  }

  private load(params: Params): void {
    this.matchupService.loadFor(this.config.source, params).subscribe({
      next: (data) => {
        this.matchupData = data;
        this.updateMetaTags();
      },
      error: (error) => {
        if (
          this.config.source === 'draft' &&
          (error?.status === 401 || error?.status === 403)
        ) {
          this.router.navigate(['/' + SHARED_MATCHUP_PATH, this.matchupId]);
          return;
        }
        this.errorService.reportError(error);
      },
    });
  }

  private updateMetaTags(): void {
    if (!this.matchupData) return;
    const [a, b] = this.matchupData.summary;
    this.meta.updateTag({
      name: 'og:title',
      content: `${this.matchupData.details.leagueName} ${this.matchupData.details.stage} | ${a.teamName} vs ${b.teamName}`,
    });
    this.meta.updateTag({
      name: 'og:description',
      content: `View the matchup between ${a.teamName} and ${b.teamName}.`,
    });
    this.meta.updateTag({ name: 'og:url', content: this.shareUrl ?? '' });
  }

  copyLink(): void {
    if (this.shareUrl && this.clipboard.copy(this.shareUrl))
      this.toasts.success('Link copied.');
    else this.toasts.error('Could not copy the link.');
  }

  copyImage(): void {
    if (this.sharing()) return;
    this.sharing.set(true);
    copyImage(this.drawImage())
      .then(() => this.toasts.success('Image copied.'))
      .catch(() => this.toasts.error('Could not copy the image.'))
      .finally(() => this.sharing.set(false));
  }

  async downloadImage(): Promise<void> {
    if (this.sharing()) return;
    this.sharing.set(true);
    try {
      downloadBlob(
        await this.drawImage(),
        fileName(this.matchupTitle(), 'png', 'matchup'),
      );
    } catch {
      this.toasts.error('Could not draw the image.');
    } finally {
      this.sharing.set(false);
    }
  }

  private drawImage(): Promise<Blob> {
    const data = this.matchupData;
    if (!data) return Promise.reject(new Error('The matchup has not loaded.'));
    const ruleset = this.rulesets.label(data.details.ruleset);
    return this.images.render(
      buildMatchupImage(
        { ...data, details: { ...data.details, ruleset } },
        this.scheduledLabel(),
      ),
    );
  }
}
