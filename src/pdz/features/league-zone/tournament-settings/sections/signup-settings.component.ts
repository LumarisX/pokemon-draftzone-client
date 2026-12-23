import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  Lifecycle,
  SIGNUP_QUESTION_TYPE_OPTIONS,
  SettingsValue,
  SignUpQuestionValue,
  questionError,
} from '../settings-schema';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { TournamentInviteRowComponent } from './invite-link-row.component';
import { SettingRowComponent } from './setting-row.component';
import { blankQuestion, dropQuestion, retireQuestion } from './settings-model';

const ROSTER_LOCKED: ReadonlySet<Lifecycle> = new Set([
  'roster-locked',
  'drafting',
  'matches',
]);

@Component({
  selector: 'pdz-signup-settings',
  imports: [
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChoiceCardComponent,
    ChoiceCardsComponent,
    ChoiceDirective,
    DisclosureComponent,
    FieldComponent,
    FormsModule,
    InputDirective,
    TournamentInviteRowComponent,
    RouterLink,
    SectionComponent,
    SelectComponent,
    SelectOptionComponent,
    SettingRowComponent,
    SlideToggleComponent,
  ],
  templateUrl: './signup-settings.component.html',
  styleUrl: './settings-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignupSettingsComponent {
  protected readonly store = inject(TournamentSettingsStore);

  protected readonly questionTypes = SIGNUP_QUESTION_TYPE_OPTIONS;
  protected readonly questionError = questionError;
  protected readonly value = this.store.draft;
  protected readonly deadlineError = computed(() =>
    this.store.errorFor('signup.deadline'),
  );
  protected readonly rosterLocked = computed(() =>
    ROSTER_LOCKED.has(this.store.phase()),
  );
  protected readonly isPrivate = computed(
    () => this.value().visibility === 'private',
  );
  protected readonly accepted = computed(() => this.store.approved().length);
  protected readonly asked = computed(() =>
    this.value().signUpQuestions.filter((question) => !question.archived),
  );
  protected readonly retired = computed(() =>
    this.value().signUpQuestions.filter((question) => question.archived),
  );
  protected readonly openQuestion = signal<string | null>(null);

  protected setAccess(access: SettingsValue['signUpAccess'] | null): void {
    if (access) this.set('signUpAccess', access);
  }

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K],
  ): void {
    this.store.write(key, value);
  }

  protected setMaxTeams(event: Event): void {
    const field = event.target as HTMLInputElement;
    const teams = Math.max(1, Math.floor(Number(field.value) || 1));
    this.set('maxTeams', teams);
    field.value = String(teams);
  }

  protected typeLabel(question: SignUpQuestionValue): string {
    return SIGNUP_QUESTION_TYPE_OPTIONS.find(
      ({ value }) => value === question.type,
    )!.label;
  }

  protected hasOptions(question: SignUpQuestionValue): boolean {
    return question.type === 'choice' || question.type === 'multi';
  }

  protected conditions(question: SignUpQuestionValue): SignUpQuestionValue[] {
    return this.asked().filter(
      ({ id, type }) => id !== question.id && type === 'boolean',
    );
  }

  protected isSaved(question: SignUpQuestionValue): boolean {
    return this.store
      .saved()
      .signUpQuestions.some(({ id }) => id === question.id);
  }

  protected patch(id: string, changes: Partial<SignUpQuestionValue>): void {
    this.set(
      'signUpQuestions',
      this.value().signUpQuestions.map((question) =>
        question.id === id ? { ...question, ...changes } : question,
      ),
    );
  }

  protected setOptions(id: string, event: Event): void {
    this.patch(id, {
      options: (event.target as HTMLTextAreaElement).value
        .split('\n')
        .map((option) => option.trim())
        .filter(Boolean),
    });
  }

  protected setCondition(id: string, questionId: string): void {
    this.patch(id, {
      dependsOnQuestionId: questionId || null,
      dependsOnEquals: questionId ? 'true' : '',
    });
  }

  protected add(): void {
    const question = blankQuestion(
      `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    );
    this.set('signUpQuestions', [...this.value().signUpQuestions, question]);
    this.openQuestion.set(question.id);
  }

  protected remove(question: SignUpQuestionValue): void {
    const questions = this.value().signUpQuestions;
    this.set(
      'signUpQuestions',
      this.isSaved(question)
        ? retireQuestion(questions, question.id)
        : dropQuestion(questions, question.id),
    );
    this.openQuestion.set(null);
  }
}
