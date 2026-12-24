import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { getLeagueLogoUrl } from '../league.util';
import { formatMilestoneTime } from '../tournament-milestones';
import {
  OpenSignUpsDialogComponent,
  OpenSignUpsDialogData,
  OpenSignUpsDialogResult,
} from './open-signups-dialog.component';
import {
  LIFECYCLE_LABELS,
  LIFECYCLE_ORDER,
  Lifecycle,
  NextStep,
  draftNotStarted,
} from './settings-schema';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { TournamentSettingsStore } from './tournament-settings.store';

type StepState = 'done' | 'current' | 'upcoming';

interface PhaseStep {
  id: Lifecycle;
  label: string;
  when: string;
  state: StepState;
}

interface StepBack {
  action: 'unlock-roster' | 'return-to-setup';
  label: string;
}

interface TodoLink {
  route: string[];
  fragment?: string;
}

interface TodoItem {
  id: string;
  icon: string;
  label: string;
  detail: string;
  action: string;
  urgent: boolean;
  link: TodoLink | null;
  phase?: PhaseAction | null;
}

type PhaseAction = 'open-signups' | 'lock-roster';

function dated(
  value: string | undefined,
  upcoming: string,
  passed: string,
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const verb = date.getTime() > Date.now() ? upcoming : passed;
  return `${verb} ${formatMilestoneTime(date)}`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

@Component({
  selector: 'pdz-manage-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    IconComponent,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './manage-overview.component.html',
  styleUrl: './manage-overview.component.scss',
})
export class ManageOverviewComponent {
  protected readonly store = inject(TournamentSettingsStore);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly rulesets = inject(RulesetLabels);

  protected readonly logoUrl = computed(() => {
    const logo = this.store.saved().logo;
    return logo ? getLeagueLogoUrl(logo) : undefined;
  });

  protected readonly detail = computed(() => {
    const tierList = this.store.artifacts().tierList;
    const teams = this.store.approved().filter((entry) => !!entry.teamId).length;
    return [
      tierList.format || null,
      this.rulesets.label(tierList.ruleset) || null,
      teams ? plural(teams, 'team', 'teams') : null,
    ].filter((part): part is string => !!part);
  });

  protected readonly phases = computed<PhaseStep[]>(() => {
    const value = this.store.saved();
    const phase = this.store.phase();
    const current = LIFECYCLE_ORDER.indexOf(phase);
    const firstDraft = this.store
      .pools()
      .map((pool) => pool.draftStart)
      .filter(Boolean)
      .sort()[0];

    const reached = (id: Lifecycle) => current >= LIFECYCLE_ORDER.indexOf(id);

    const when: Record<Lifecycle, string> = {
      setup: current > 0 ? 'Done' : 'Now',
      signups: reached('roster-locked')
        ? 'Closed'
        : reached('signups')
          ? (dated(value.signUpDeadline, 'Close', 'Closed') ?? 'Open')
          : 'Not open yet',
      'roster-locked': reached('roster-locked') ? 'Locked' : 'Not locked',
      drafting: dated(firstDraft, 'Opens', 'Opened') ?? 'Not scheduled',
      matches: dated(value.seasonStart, 'Starts', 'Started') ?? 'No start date',
      completed: reached('completed') ? 'Completed' : 'Not finished',
    };

    return LIFECYCLE_ORDER.map((id, index) => ({
      id,
      label: LIFECYCLE_LABELS[id],
      when: when[id],
      state:
        index < current || (id === 'completed' && reached('completed'))
          ? 'done'
          : index === current
            ? 'current'
            : 'upcoming',
    }));
  });

  protected readonly stepBack = computed<StepBack | null>(() => {
    const phase = this.store.phase();
    if (phase === 'roster-locked')
      return { action: 'unlock-roster', label: 'Unlock Roster' };
    if (phase === 'signups' && !this.store.signUps().length)
      return { action: 'return-to-setup', label: 'Back to Setup' };
    return null;
  });

  private readonly needsYou = computed<TodoItem[]>(() => {
    const items: TodoItem[] = [];

    for (const pool of this.store.pools()) {
      if (draftNotStarted(pool.status) || pool.status === 'COMPLETED') continue;
      const paused = pool.status === 'PAUSED';
      items.push({
        id: `draft-${pool.id}`,
        icon: paused ? 'pause_circle' : 'sports_esports',
        label: paused ? `${pool.name} is paused` : `${pool.name} is drafting`,
        detail: paused
          ? 'No one can pick until you resume it.'
          : 'Skip, undo or pause picks from Draft Control.',
        action: 'Open Draft Control',
        urgent: paused,
        link: { route: ['pools', pool.slug, 'draft'] },
      });
    }

    const reports = this.store.pendingReports();
    if (reports) {
      items.push({
        id: 'reports',
        icon: 'scoreboard',
        label: `${plural(reports, 'report', 'reports')} to review`,
        detail: 'Coaches sent in results that need your approval.',
        action: 'Review Results',
        urgent: true,
        link: { route: ['results'] },
      });
    }

    const trades = this.store.pendingTrades();
    if (trades) {
      items.push({
        id: 'trades',
        icon: 'swap_horiz',
        label: `${plural(trades, 'trade', 'trades')} pending`,
        detail: 'Approve or reject them before they go through.',
        action: 'Review Trades',
        urgent: true,
        link: { route: ['trades'] },
      });
    }

    const pending = this.store.statusCounts().pending;
    if (pending && this.store.phase() !== 'signups') {
      items.push({
        id: 'late-signups',
        icon: 'person_search',
        label: `${plural(pending, 'sign-up', 'sign-ups')} to review`,
        detail: 'Late applicants can join as subs or replace a coach.',
        action: 'Review',
        urgent: false,
        link: { route: ['sign-ups'] },
      });
    }

    return items;
  });

  protected readonly todo = computed<TodoItem[]>(() => [
    ...this.needsYou(),
    ...this.store.nextSteps().map((step) => this.fromStep(step)),
  ]);

  protected readonly allClear = computed(() => {
    const phase = this.store.phase();
    if (phase === 'completed')
      return 'This tournament is completed. Its results and placements are locked.';
    if (phase === 'matches') return 'Results and trades that need you show up here.';
    if (phase === 'drafting') return 'Everything is ready for the season.';
    return 'Everything is ready for the draft.';
  });

  private fromStep(step: NextStep): TodoItem {
    const link: TodoLink | null =
      step.target.kind === 'settings'
        ? { route: ['settings'], fragment: step.target.anchor }
        : step.target.kind === 'page'
          ? { route: step.target.path }
          : null;
    return {
      id: step.id,
      icon: step.icon,
      label: step.label,
      detail: step.detail,
      action: step.action,
      urgent: false,
      link,
      phase: step.target.kind === 'phase' ? step.target.action : null,
    };
  }

  protected runPhase(action: PhaseAction | null): void {
    if (action === 'open-signups') {
      void this.openSignUps();
      return;
    }
    if (action) this.movePhase(action);
  }

  protected movePhase(action: PhaseAction | StepBack['action']): void {
    this.store.transitionPhase(action).subscribe({ error: () => undefined });
  }

  protected async openSignUps(): Promise<void> {
    const saved = this.store.saved();
    const result = await this.dialog.open<
      OpenSignUpsDialogComponent,
      OpenSignUpsDialogResult,
      OpenSignUpsDialogData
    >(OpenSignUpsDialogComponent, {
      heading: 'Open Sign-Ups',
      subheading: 'Coaches can apply as soon as you open them.',
      size: 'sm',
      data: {
        deadline: saved.signUpDeadline,
        access: saved.signUpAccess,
        private: saved.visibility === 'private',
      },
    }).closed;
    if (!result) return;

    this.store.openSignUps(result.deadline, result.access).subscribe({
      error: () => this.toast.error(this.store.saveError() ?? 'Could not open sign-ups.'),
    });
  }
}
