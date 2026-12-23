import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { profileLink } from '@pdz/core/route-paths';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { LeagueZoneService } from '../league-zone.service';
import {
  backgroundSummary,
  dropLines,
  dropSummary,
  elsewhereSummary,
  lastSeasonResult,
} from './coach-background';
import { SignUpAnswerValue, SignUpValue } from './settings-schema';
import { TournamentSettingsStore } from './tournament-settings.store';

type DiscordIssue = { icon: string; text: string; warn: boolean };

@Component({
  selector: 'pdz-signup-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    ChipComponent,
    IconComponent,
    TeamComponent,
  ],
  templateUrl: './signup-row.component.html',
  styleUrl: './signup-row.component.scss',
  host: {
    class: 'signup-row',
    '[class.signup-row--flagged]': 'entry().background?.drops?.flagged',
    '[class.signup-row--staged]': 'staged()',
    '[class.signup-row--selected]': 'selected()',
  },
})
export class SignUpRowComponent {
  private readonly store = inject(TournamentSettingsStore);
  private readonly league = inject(LeagueZoneService);

  readonly entry = input.required<SignUpValue>();
  readonly selected = input(false, { transform: booleanAttribute });

  protected readonly open = signal(false);
  protected readonly profileLink = profileLink;

  protected readonly staged = computed(() =>
    this.store.stagedSignUpIds().has(this.entry().applicationId),
  );

  protected readonly name = computed(() => {
    const entry = this.entry();
    return entry.teamName.trim() || entry.coach;
  });

  protected readonly teamLink = computed(() => {
    const leagueSlug = this.league.leagueSlug();
    const tournamentSlug = this.league.tournamentSlug();
    const teamSlug = this.entry().teamSlug;
    if (!leagueSlug || !tournamentSlug || !teamSlug) return null;
    return [
      '/leagues',
      leagueSlug,
      'tournaments',
      tournamentSlug,
      'teams',
      teamSlug,
    ];
  });

  protected readonly discordChecked = computed(
    () =>
      !!this.store.saved().discordGuildId &&
      this.store.discordMembers() !== null,
  );
  protected readonly discordMember = computed(() =>
    this.store.discordMembers()?.get(this.entry().applicationId),
  );

  protected readonly discordIssue = computed<DiscordIssue | null>(() => {
    const entry = this.entry();
    if (!this.discordChecked() || entry.departed) return null;
    if (entry.status === 'denied' || entry.status === 'dropped') return null;
    if (!entry.discordConnected)
      return {
        icon: 'link_off',
        text: 'No Discord account linked',
        warn: false,
      };
    if (!this.discordMember())
      return { icon: 'warning', text: 'Not in the Discord server', warn: true };
    if (
      entry.teamId &&
      entry.status === 'approved' &&
      this.store.saved().discordCoachRoleId &&
      !this.discordMember()?.hasRole
    )
      return { icon: 'warning', text: 'Missing the coach role', warn: true };
    return null;
  });

  protected readonly background = computed(() => {
    const background = this.entry().background;
    if (!background) return null;
    const last = background.here.last;
    return {
      summary: backgroundSummary(background),
      drops: dropSummary(background),
      flagged: background.drops.flagged,
      returning: background.status === 'returning',
      seasonsHere: background.here.seasons,
      last: last
        ? {
            ...last,
            result: lastSeasonResult(last),
            link: [
              '/leagues',
              last.leagueSlug,
              'tournaments',
              last.tournamentSlug,
              'teams',
              last.teamSlug,
            ],
          }
        : null,
      elsewhere: elsewhereSummary(background),
      dropLines: dropLines(background),
      counted: background.drops.of,
    };
  });

  protected readonly applied = computed(() => {
    const date = new Date(this.entry().signedUpAt);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  });

  protected answerText(answer: SignUpAnswerValue): string {
    const joined = answer.values.join(', ');
    if (joined === 'true') return 'Yes';
    if (joined === 'false') return 'No';
    return joined || '—';
  }

  protected toggle(): void {
    this.open.update((open) => !open);
  }

  protected undo(): void {
    this.store.undoSignUp(this.entry().applicationId);
  }
}
