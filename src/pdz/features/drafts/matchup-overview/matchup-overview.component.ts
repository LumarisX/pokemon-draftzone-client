import { Clipboard } from '@angular/cdk/clipboard';
import { Component, HostListener, inject, OnInit, signal } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { LEAGUE_ZONE_PATH, SHARED_MATCHUP_PATH } from '@pdz/core/route-paths';
import {
  canCopyImage,
  copyImage,
  downloadBlob,
  fileName,
} from '@pdz/core/utils/canvas-image';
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
import { Observable, combineLatest } from 'rxjs';
import { MatchupData, Summary } from './matchup-interface';
import { DRAFT_MATCHUP_PAGE, MatchupPageConfig } from './matchup-page.config';
import { MatchupNotesTarget, MatchupService } from './matchup.service';
import { buildMatchupImage, MatchupImageService } from './matchup-image';
import { MatchupBreakdownComponent } from './matchup/matchup-breakdown.component';
import { TeambuilderComponent } from '@pdz/features/teambuilder/ui/teambuilder.component';
import type { TeambuilderContext } from '@pdz/features/teambuilder/teambuilder.context';
import { MatchupNotesComponent } from './notes/matchup-notes.component';
import {
  DraftMatchActionsService,
  DraftMatchRef,
} from '@pdz/features/drafts/draft-overview/draft-match-actions.service';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { RulesetLabelPipe } from '@pdz/shared/pipes/ruleset-label.pipe';
import { RouterLink } from '@angular/router';

type PanelTool = 'teambuilder' | 'notes';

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
    RulesetLabelPipe,
    SkeletonComponent,
    SpriteComponent,
    TeambuilderComponent,
  ],
})
export class MatchupOverviewComponent implements OnInit {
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

  panelTool: PanelTool | null = null;
  isResizing: boolean = false;
  panelWidthPercent: number = 40;
  private readonly MIN_WIDTH_PERCENT = 15;
  private readonly MAX_WIDTH_PERCENT = 70;
  isMobile: boolean = false;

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
    this.panelTool = tool;
  }

  closePanel(): void {
    this.panelTool = null;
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

  startResize(event: MouseEvent): void {
    if (this.isMobile) return;
    event.preventDefault();
    this.isResizing = true;
  }

  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent): void {
    if (!this.isResizing || this.isMobile) return;

    const containerWidth = window.innerWidth;
    const mouseX = event.clientX;
    const newWidthPercent = ((containerWidth - mouseX) / containerWidth) * 100;

    this.panelWidthPercent = Math.min(
      this.MAX_WIDTH_PERCENT,
      Math.max(this.MIN_WIDTH_PERCENT, newWidthPercent),
    );
  }

  @HostListener('document:mouseup')
  onMouseUp(): void {
    this.isResizing = false;
  }

  @HostListener('window:resize')
  checkIfMobile(): void {
    this.isMobile = window.innerWidth < 768;
  }

  ngOnInit(): void {
    this.checkIfMobile();

    combineLatest([this.route.data, this.route.params]).subscribe(
      ([data, params]) => {
        this.config = (data['matchup'] as MatchupPageConfig) ?? this.config;
        this.matchupId = this.resolveMatchupId(params);
        this.tournamentId = params['teamId'];
        this.shareUrl = this.resolveShareUrl(params);
        this.notesTarget = this.resolveNotesTarget(params);
        this.backLink = this.resolveBackLink(params);
        this.load(params);
      },
    );
  }

  private resolveMatchupId(params: Params): string {
    switch (this.config.source) {
      case 'league':
        return params['matchupSlug'];
      case 'shared':
        return params['id'];
      default:
        return params['matchupId'];
    }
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

  private fetch(params: Params): Observable<MatchupData> {
    if (this.config.source === 'league') {
      return this.matchupService.getLeagueMatchup(
        params['leagueSlug'],
        params['tournamentSlug'],
        this.matchupId,
      );
    }
    return this.matchupService.getMatchup(this.matchupId, {
      suppressErrorReporting: this.config.source === 'draft',
    });
  }

  private load(params: Params): void {
    this.fetch(params).subscribe({
      next: (data) => {
        this.matchupData = data;
        this.teambuilderContext = this.buildTeambuilderContext(data);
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

  teambuilderContext: TeambuilderContext | null = null;

  private buildTeambuilderContext(data: MatchupData): TeambuilderContext {
    return {
      type: 'matchup',
      id: this.matchupId,
      ruleset: data.details.ruleset,
      level: data.details.level,
      roster: (data.summary[0]?.team ?? []).map((pokemon) => ({
        id: pokemon.id,
        name: pokemon.name,
        shiny: pokemon.shiny,
        nickname: pokemon.nickname,
      })),
      opponent: (data.speedchart.teams[1] ?? []).map((pokemon) => ({
        id: pokemon.id,
        name: pokemon.name,
        shiny: pokemon.shiny,
        weak: data.typechart[1]?.team.find((entry) => entry.id === pokemon.id)
          ?.weak[0],
        tiers: pokemon.tiers,
      })),
    };
  }
}
