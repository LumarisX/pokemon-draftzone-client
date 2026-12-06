import {
  Component,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  Output,
  input,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterModule } from '@angular/router';
import { BehaviorSubject, filter, Subject, takeUntil } from 'rxjs';
import { Draft, DraftPokemon } from '@pdz/features/drafts/draft.model';
import { DataService } from '@pdz/core/services/data.service';
import { DRAFT_AREA } from '@pdz/features/drafts/draft-area';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { FormatSelectComponent } from '@pdz/shared/dropdowns/format-select/format.component';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import {
  PokemonFormGroup,
  TeamEditorComponent,
} from '@pdz/features/drafts/draft-overview/draft-form/components/team-editor/team-editor.component';
import {
  FieldErrorDirective,
} from '@pdz/shared/inputs/field/field-message.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { DEFAULT_RULESET } from '@pdz/core/rulesets';

@Component({
  selector: 'pdz-draft-form-core',
  host: { '[attr.title]': 'null' },
  imports: [
    RouterModule,
    ReactiveFormsModule,
    ButtonComponent,
    FormatSelectComponent,
    PageHeaderComponent,
    RulesetSelectComponent,
    IconComponent,
    TeamEditorComponent,
    FieldComponent,
    InputDirective,
    FieldErrorDirective,
  ],
  templateUrl: './draft-form-core.component.html',
  styleUrl: './draft-form-core.component.scss',
})
export class DraftFormCoreComponent implements OnInit, OnDestroy {
  private dataService = inject(DataService);

  destroy$ = new Subject<void>();
  pokemonList$ = new BehaviorSubject<DraftPokemon[]>([]);
  draftForm!: DraftForm;
  isImporting = false;
  submitAttempted = false;

  readonly backLink = input<unknown[]>(inject(DRAFT_AREA).home);
  readonly backLabel = input('Dashboard');
  readonly title = input('Track a League');
  readonly help = input<string>();
  readonly submitLabel = input('Save Changes');
  readonly params = input<Partial<Draft>>({});
  @Output() formSubmitted = new EventEmitter<DraftFormData>();

  ngOnInit(): void {
    this.draftForm = new DraftForm(this.params(), this.pokemonList$);
    this.draftForm.controls.details.controls.ruleset.valueChanges
      .pipe(
        filter((ruleset) => ruleset !== null),
        takeUntil(this.destroy$),
      )
      .subscribe((ruleset) => {
        this.loadPokemonList(ruleset);
      });
    this.loadPokemonList(
      this.draftForm.controls.details.controls.ruleset.value,
    );
    this.draftForm.setValidators(this.validateDraftForm);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get leagueNameControl(): FormControl<string> {
    return this.draftForm.controls.details.controls.leagueName;
  }

  get teamNameControl(): FormControl<string> {
    return this.draftForm.controls.details.controls.teamName;
  }

  get teamCount(): number {
    return this.draftForm?.controls.team.length ?? 0;
  }

  private loadPokemonList(ruleset: string): void {
    this.dataService.getPokemonList(ruleset).subscribe((list) => {
      this.pokemonList$.next(list);
      this.draftForm.controls.team.controls.forEach((group) => {
        group.controls.pokemon.updateValueAndValidity();
      });
    });
  }

  validateDraftForm(control: AbstractControl) {
    const formGroup = control as FormGroup;
    const teamArray = formGroup.get('team') as FormArray;
    if (teamArray.length === 0) {
      return { emptyTeam: true };
    }
    return null;
  }

  showError(control: FormControl, error: string): boolean {
    return control.hasError(error) && (control.touched || this.submitAttempted);
  }

  onSubmit() {
    this.submitAttempted = true;
    if (this.draftForm.valid) {
      this.formSubmitted.emit(this.draftForm.toValue());
    } else {
      this.draftForm.markAllAsTouched();
    }
  }

  openLink(url: string) {
    let trimmed = url.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      trimmed = 'https://' + trimmed;
    }
    window.open(trimmed, '_blank');
  }
}

function sluggableCharacterValidator(
  control: AbstractControl,
): ValidationErrors | null {
  const value = control.value as string | null;
  if (!value || !/[\p{L}\p{N}]/u.test(value)) {
    return { noSluggableCharacter: true };
  }
  return null;
}

export type DraftFormData = {
  leagueName: string;
  teamName: string;
  format: string;
  ruleset: string;
  doc: string | undefined;
  coach: string | undefined;
  team: DraftPokemon[];
};

export class DraftForm extends FormGroup<{
  details: FormGroup<{
    leagueName: FormControl<string>;
    teamName: FormControl<string>;
    format: FormControl<string>;
    ruleset: FormControl<string>;
    doc: FormControl<string>;
    coach: FormControl<string>;
  }>;
  team: FormArray<PokemonFormGroup>;
}> {
  constructor(
    params: Partial<Draft>,
    pokemonList$: BehaviorSubject<DraftPokemon[]>,
  ) {
    super({
      details: new FormGroup({
        leagueName: new FormControl(params?.leagueName ?? '', {
          nonNullable: true,
          validators: [Validators.required, sluggableCharacterValidator],
        }),
        teamName: new FormControl(params?.teamName ?? '', {
          nonNullable: true,
          validators: Validators.required,
        }),
        format: new FormControl(params?.format ?? 'Singles', {
          nonNullable: true,
          validators: Validators.required,
        }),
        ruleset: new FormControl(params?.ruleset ?? DEFAULT_RULESET, {
          nonNullable: true,
          validators: Validators.required,
        }),
        doc: new FormControl(params?.doc ?? '', {
          nonNullable: true,
        }),
        coach: new FormControl(params?.coach ?? '', {
          nonNullable: true,
        }),
      }),
      team: new FormArray(
        params.team
          ? params.team.map(
              (pokemon) => new PokemonFormGroup(pokemon, pokemonList$),
            )
          : ([] as PokemonFormGroup[]),
      ),
    });
  }

  toValue(): DraftFormData {
    return {
      leagueName: this.controls.details.controls.leagueName.value,
      teamName: this.controls.details.controls.teamName.value,
      format: this.controls.details.controls.format.value,
      ruleset: this.controls.details.controls.ruleset.value,
      doc: this.controls.details.controls.doc.value || undefined,
      coach: this.controls.details.controls.coach.value.trim() || undefined,
      team: this.controls.team.controls.map((pokemonGroup) =>
        pokemonGroup.toPokemon(),
      ),
    };
  }
}
