import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LEAGUE_ZONE_PATH,
  PRIVACY_PATH,
  TERMS_PATH,
} from '@pdz/core/route-paths';
import { toApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  DISCORD_ERROR,
  DiscordConnectionService,
} from '@pdz/features/account/discord-connection.service';
import { Me, RoleService } from '@pdz/core/services/role.service';
import { TelemetryService } from '@pdz/core/telemetry/telemetry.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import {
  SIGN_UP_LIMITS,
  discordInviteUrl,
  getLeagueLogoUrl,
} from '@pdz/features/league-zone/league.util';
import { TeamIdentityPickerComponent } from '@pdz/features/league-zone/team-identity/team-identity-picker.component';
import {
  TeamIdentityChoice,
  identityPayload,
  isChoiceComplete,
} from '@pdz/features/league-zone/team-identity/team-identity.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { FieldErrorDirective } from '@pdz/shared/inputs/field/field-message.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { RulesetLabelPipe } from '@pdz/shared/pipes/ruleset-label.pipe';
import { catchError, firstValueFrom, of, take } from 'rxjs';

type AnswerValue = string | string[];

@Component({
  selector: 'pdz-league-sign-up',
  templateUrl: './league-sign-up.component.html',
  styleUrl: './league-sign-up.component.scss',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    RulesetLabelPipe,
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChoiceDirective,
    FieldComponent,
    FieldErrorDirective,
    InputDirective,
    EmptyStateComponent,
    SkeletonLayoutComponent,
    PageComponent,
    PageHeaderComponent,
    SelectComponent,
    SelectOptionComponent,
    TeamIdentityPickerComponent,
  ],
})
export class LeagueSignUpComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly leagueService = inject(LeagueZoneService);
  private readonly router = inject(Router);
  private readonly roleService = inject(RoleService);
  private readonly telemetry = inject(TelemetryService);
  private readonly discordConnection = inject(DiscordConnectionService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limits = SIGN_UP_LIMITS;
  protected readonly timezones = Intl.supportedValuesOf('timeZone');
  private readonly invite =
    new URLSearchParams(window.location.search).get('invite') ?? undefined;

  readonly signupForm = this.fb.nonNullable.group({
    name: [''],
    gameName: ['', Validators.required],
    timezone: [
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      Validators.required,
    ],
    confirm: [false, Validators.requiredTrue],
    answers: this.fb.group({}),
  });

  readonly leagueInfo = signal<League.LeagueInfo | null>(null);
  protected readonly loadError = signal('');
  readonly isCheckingSignUp = signal(true);
  readonly wantsToSignUpAsSub = signal(false);
  readonly isSubmitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly connectedDiscord = signal<string | null>(null);
  readonly displayName = signal('');
  readonly discordRefused = signal(false);
  readonly connectingDiscord = signal(false);
  readonly discordConnectError = signal<string | null>(null);
  readonly discordRequired = computed(
    () => this.leagueInfo()?.requireDiscord === true || this.discordRefused(),
  );
  readonly needsDiscord = computed(
    () => this.discordRequired() && !this.connectedDiscord(),
  );
  readonly identity = signal<TeamIdentityChoice | null>(null);
  readonly identityReady = computed(() => isChoiceComplete(this.identity()));

  readonly unavailable = computed<'closed' | 'invite' | null>(() => {
    const access = this.leagueInfo()?.signUpAccess;
    if (access === 'closed') return 'closed';
    if (access === 'invite' && !this.invite) return 'invite';
    return null;
  });

  readonly closed = computed(() => this.leagueInfo()?.signUpMode === 'sub');

  readonly rosterLocked = computed(() => {
    const phase = this.leagueInfo()?.phase;
    return !!phase && phase !== 'setup' && phase !== 'signups';
  });

  readonly logoUrl = computed(() => getLeagueLogoUrl(this.leagueInfo()?.logo));
  readonly discordUrl = computed(() =>
    discordInviteUrl(this.leagueInfo()?.discord),
  );

  readonly privacyLink = ['/', PRIVACY_PATH];
  readonly termsLink = ['/', TERMS_PATH];

  readonly rulesLink = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.leagueService.leagueSlug(),
    'tournaments',
    this.leagueInfo()?.tournamentSlug ?? this.leagueService.tournamentSlug(),
    'rules',
  ]);

  private get answerGroup(): FormGroup {
    return this.signupForm.controls.answers;
  }

  private get questions(): League.SignUpQuestion[] {
    return this.leagueInfo()?.signUpQuestions ?? [];
  }

  ngOnInit(): void {
    this.leagueService
      .getCoachData({ suppressStatuses: [404] })
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((coachData) => {
        if (coachData) this.navigateToTeam(coachData.teamSlug);
        else this.isCheckingSignUp.set(false);
      });

    this.loadLeagueInfo();

    this.roleService.me$
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((me) => this.prefill(me));

    this.answerGroup.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.syncAnswerValidators());
  }

  protected loadLeagueInfo(): void {
    this.loadError.set('');
    this.leagueService
      .getLeagueInfo()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (leagueInfo) => {
          this.leagueInfo.set(leagueInfo);
          this.buildAnswerControls();
        },
        error: (error) =>
          this.loadError.set(
            apiErrorMessage(
              error,
              'The tournament did not come back from the server.',
            ),
          ),
      });
  }

  protected showError(control: 'gameName') {
    const field = this.signupForm.controls[control];
    return field.touched && field.hasError('required');
  }

  protected visibleQuestions(): League.SignUpQuestion[] {
    return this.questions.filter((question) => {
      if (!question.dependsOn) return true;
      return (
        String(this.answerGroup.get(question.dependsOn.questionId)?.value ?? '') ===
        question.dependsOn.equals
      );
    });
  }

  protected answerInvalid(question: League.SignUpQuestion): boolean {
    const control = this.answerGroup.get(question.id);
    return !!control && control.touched && control.invalid;
  }

  protected isMultiChecked(question: League.SignUpQuestion, option: string) {
    const value = this.answerGroup.get(question.id)?.value as AnswerValue;
    return Array.isArray(value) && value.includes(option);
  }

  protected toggleMulti(question: League.SignUpQuestion, option: string) {
    const control = this.answerGroup.get(question.id);
    if (!control) return;
    const current = (control.value as string[]) ?? [];
    control.setValue(
      current.includes(option)
        ? current.filter((entry) => entry !== option)
        : [...current, option],
    );
    control.markAsTouched();
  }

  protected connectDiscord(): void {
    if (this.connectingDiscord()) return;
    this.connectingDiscord.set(true);
    this.discordConnectError.set(null);
    this.discordConnection
      .begin(this.router.url)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ url }) => this.discordConnection.go(url),
        error: (error) => {
          this.connectingDiscord.set(false);
          this.discordConnectError.set(
            apiErrorMessage(error, 'Could not start connecting Discord.'),
          );
        },
      });
  }

  async onSubmit(): Promise<void> {
    if (this.isSubmitting()) return;

    const tournamentSlug = this.leagueService.tournamentSlug();
    const identity = this.identity();
    if (
      this.signupForm.invalid ||
      this.needsDiscord() ||
      !tournamentSlug ||
      !isChoiceComplete(identity)
    ) {
      this.signupForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.submitError.set(null);

    try {
      const { answers: rawAnswers, ...fields } = this.signupForm.getRawValue();
      const visible = new Set(this.visibleQuestions().map((q) => q.id));
      const answers: League.SignUpAnswer[] = Object.entries(
        (rawAnswers ?? {}) as Record<string, AnswerValue>,
      )
        .filter(([questionId]) => visible.has(questionId))
        .map(([questionId, value]) => ({
          questionId,
          values: (Array.isArray(value) ? value : [value]).filter(
            (entry) => `${entry}`.trim().length > 0,
          ),
        }))
        .filter((answer) => answer.values.length > 0);

      await firstValueFrom(
        this.leagueService.signUp(
          {
            ...fields,
            intent: this.wantsToSignUpAsSub() ? 'sub' : 'team',
            answers,
            ...identityPayload(identity),
          },
          this.invite,
        ),
      );

      this.telemetry.action('sign-up-sent');
      this.roleService.reload().pipe(take(1)).subscribe();
      this.navigateToTeam();
    } catch (error) {
      if (toApiError(error)?.code === DISCORD_ERROR.required) {
        this.discordRefused.set(true);
      } else {
        this.submitError.set(
          apiErrorMessage(error, 'Sign up failed. Please try again.'),
        );
      }
    } finally {
      this.isSubmitting.set(false);
    }
  }

  private prefill(me: Me | null): void {
    const controls = this.signupForm.controls;
    this.displayName.set(me?.displayName ?? '');
    if (me?.profile.gameName && !controls.gameName.value) {
      controls.gameName.setValue(me.profile.gameName);
    }
    this.connectedDiscord.set(me?.discord?.username ?? null);
    if (me?.profile.timezone && !controls.timezone.dirty) {
      controls.timezone.setValue(me.profile.timezone);
    }
  }

  private buildAnswerControls(): void {
    for (const question of this.questions) {
      if (this.answerGroup.contains(question.id)) continue;
      this.answerGroup.addControl(
        question.id,
        this.fb.control<AnswerValue>(question.type === 'multi' ? [] : ''),
      );
    }
    this.syncAnswerValidators();
  }

  private syncAnswerValidators(): void {
    const visible = new Set(this.visibleQuestions().map((q) => q.id));
    for (const question of this.questions) {
      const control = this.answerGroup.get(question.id);
      if (!control) continue;
      if (question.required && visible.has(question.id)) {
        control.setValidators(
          question.type === 'multi' ? Validators.minLength(1) : Validators.required,
        );
      } else {
        control.clearValidators();
      }
      control.updateValueAndValidity({ emitEvent: false });
    }
  }

  private navigateToTeam(teamSlug?: string): void {
    const base = [
      '/',
      LEAGUE_ZONE_PATH,
      this.leagueService.leagueSlug(),
      'tournaments',
      this.leagueService.tournamentSlug(),
    ];
    this.router.navigate(teamSlug ? [...base, 'teams', teamSlug] : base);
  }
}
