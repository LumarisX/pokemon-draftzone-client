import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { GradeComponent } from '@pdz/shared/data/grade/grade.component';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import {
  BallotGrade,
  FactorScores,
  letterCounts,
  NOTE_MAX_LENGTH,
  RANKING_FACTORS,
  RankingFactor,
  TeamCrowd,
} from '../power-rankings.model';

const FACTOR_VALUES = [1, 2, 3, 4, 5] as const;

@Component({
  selector: 'pdz-ranking-team-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ButtonComponent,
    FieldComponent,
    GradeComponent,
    InputDirective,
    MeterComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
  ],
  templateUrl: './ranking-team-panel.component.html',
  styleUrl: './ranking-team-panel.component.scss',})
export class RankingTeamPanelComponent {
  readonly mode = input<'mine' | 'crowd'>('crowd');
  readonly crowd = input<TeamCrowd | null>(null);
  readonly grade = input<BallotGrade | null>(null);
  readonly readonly = input(false, { transform: booleanAttribute });

  readonly factorsChange = output<FactorScores | undefined>();
  readonly noteChange = output<string>();

  protected readonly factors = RANKING_FACTORS;
  protected readonly factorValues = FACTOR_VALUES;
  protected readonly noteMax = NOTE_MAX_LENGTH;

  protected readonly letters = computed(() => {
    const crowd = this.crowd();
    return crowd?.ballots ? letterCounts(crowd.distribution) : [];
  });

  protected readonly crowdFactors = computed(() => {
    const factors = this.crowd()?.factors ?? {};
    return RANKING_FACTORS.flatMap((factor) => {
      const value = factors[factor.key];
      return value === undefined ? [] : [{ ...factor, value }];
    });
  });

  protected readonly hasFactors = computed(
    () => Object.keys(this.grade()?.factors ?? {}).length > 0,
  );

  protected setFactor(factor: RankingFactor, value: number): void {
    this.factorsChange.emit({ ...this.grade()?.factors, [factor]: value });
  }

  protected clearFactors(): void {
    this.factorsChange.emit(undefined);
  }

  protected setNote(value: string): void {
    this.noteChange.emit(value.slice(0, NOTE_MAX_LENGTH));
  }

  protected formatFactor(value: number): string {
    return value.toFixed(1);
  }
}
