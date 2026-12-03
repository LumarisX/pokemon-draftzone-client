import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
} from '@angular/cdk/drag-drop';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { GradeComponent } from '@pdz/shared/data/grade/grade.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import {
  gradeColor,
  GradeLetter,
  gradeFrom,
  gradeModifier,
} from '@pdz/shared/data/grade/grade';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import {
  BallotGrade,
  boardRows,
  RankingPool,
  RankingTeam,
} from '../power-rankings.model';

export type BoardPlacement = {
  team: string;
  letter: GradeLetter | null;
  before: string | null;
};

const UNGRADED = 'ungraded';

@Component({
  selector: 'pdz-ranking-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CdkDrag,
    CdkDropList,
    CdkDropListGroup,
    GradeComponent,
    IconComponent,
    SpriteComponent,
    TeamLogoComponent,
  ],
  templateUrl: './ranking-board.component.html',
  styleUrl: './ranking-board.component.scss',
})
export class RankingBoardComponent {
  readonly teams = input.required<RankingTeam[]>();
  readonly grades = input.required<BallotGrade[]>();
  readonly pools = input<RankingPool[]>([]);
  readonly selected = input<string | null>(null);
  readonly readonly = input(false, { transform: booleanAttribute });

  readonly placed = output<BoardPlacement>();
  readonly selectTeam = output<string>();

  private readonly board = computed(() =>
    boardRows(this.teams(), this.grades()),
  );

  protected readonly rows = computed(() => {
    const { rows, ungraded } = this.board();
    const letters = rows.map((row) => ({
      id: row.letter as string,
      letter: row.letter as GradeLetter | null,
      label: `${row.letter} Tier`,
      teams: row.teams,
    }));
    return this.readonly()
      ? letters
      : [
          ...letters,
          { id: UNGRADED, letter: null, label: 'Ungraded', teams: ungraded },
        ];
  });

  private readonly gradeByTeam = computed(
    () => new Map(this.grades().map((grade) => [grade.team, grade.grade])),
  );

  private readonly noted = computed(
    () =>
      new Set(
        this.grades()
          .filter((grade) => grade.note?.trim())
          .map((grade) => grade.team),
      ),
  );

  protected hasNote(teamId: string): boolean {
    return this.readonly() && this.noted().has(teamId);
  }

  private readonly poolNames = computed(() =>
    this.pools().length > 1
      ? new Map(this.pools().map((pool) => [pool.id, pool.name]))
      : null,
  );

  protected letterFill(letter: GradeLetter): string | null {
    return gradeColor(gradeFrom(letter));
  }

  protected modified(teamId: string): number | null {
    const grade = this.gradeByTeam().get(teamId);
    return grade != null && gradeModifier(grade) ? grade : null;
  }

  protected meta(team: RankingTeam): string {
    return [team.coach, this.poolNames()?.get(team.pool)].filter(Boolean).join(' · ');
  }

  protected drop(event: CdkDragDrop<string, string, string>): void {
    const target = event.container.data;
    const letter = target === UNGRADED ? null : (target as GradeLetter);
    const teamId = event.item.data;
    const row =
      this.rows()
        .find((entry) => entry.id === target)
        ?.teams.filter((team) => team.id !== teamId) ?? [];
    this.placed.emit({
      team: teamId,
      letter,
      before: row[event.currentIndex]?.id ?? null,
    });
  }
}
