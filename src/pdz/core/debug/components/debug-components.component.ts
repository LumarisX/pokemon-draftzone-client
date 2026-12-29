import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { BehaviorSubject } from 'rxjs';
import {
  ButtonColor,
  ButtonComponent,
  ButtonSize,
  ButtonVariant,
} from '@pdz/shared/buttons/button/button.component';
import {
  BadgeTone,
  BadgeVariant,
} from '@pdz/shared/data/badge/badge.component';
import {
  CardColor,
  CardComponent,
  CardPadding,
  CardTone,
} from '@pdz/shared/data/card/card.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { SkeletonComponent } from '@pdz/shared/data/skeleton/skeleton.component';
import {
  SkeletonLayout,
  SkeletonLayoutComponent,
} from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { PickOrderDiagramComponent } from '@pdz/features/league-zone/tournament-settings/pick-order-diagram.component';
import { createSet, getStatSystem } from '@pdz/sets';
import { SetEditorComponent } from '@pdz/shared/widgets/set-editor/set-editor.component';
import { StepperComponent } from '@pdz/shared/inputs/stepper/stepper.component';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { TabNavComponent } from '@pdz/shared/layout/tab-nav/tab-nav.component';
import { TabNavLinkComponent } from '@pdz/shared/layout/tab-nav/tab-nav-link.component';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  DialogComponent,
  DialogSize,
} from '@pdz/shared/dialogs/dialog/dialog.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import {
  SpriteComponent,
  SpriteSize,
  SpriteState,
} from '@pdz/shared/images/sprite/sprite.component';
import { RosterSpritesComponent } from '@pdz/shared/images/roster-sprites/roster-sprites.component';
import { RosterPatternComponent } from '@pdz/shared/images/roster-pattern/roster-pattern.component';
import { SeasonMvpComponent } from '@pdz/shared/data/season-mvp/season-mvp.component';
import {
  TeamRosterComponent,
  TeamRosterLine,
} from '@pdz/shared/data/team-roster/team-roster.component';
import {
  PodiumComponent,
  PodiumPlace,
} from '@pdz/shared/data/podium/podium.component';
import {
  AchievementBadgeComponent,
  AchievementRarity,
  RARITY_ORDER,
} from '@pdz/shared/data/achievement/achievement-badge.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import {
  MatchupComponent,
  MatchupTeam,
} from '@pdz/shared/data/matchup/matchup.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import {
  StatTableEntry,
  StatTableKey,
  StatTableSort,
  statTableValue,
} from '@pdz/shared/data/stat-table/stat-table';
import { StatStripComponent } from '@pdz/shared/data/stat-table/stat-strip.component';
import { StatTableComponent } from '@pdz/shared/data/stat-table/stat-table.component';
import { StatTableFootComponent } from '@pdz/shared/data/stat-table/stat-table-foot.component';
import { StatTableRowComponent } from '@pdz/shared/data/stat-table/stat-table-row.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { TourComponent, TourStep } from '@pdz/shared/feedback/tour/tour.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import {
  PageSection,
  PageSectionsComponent,
} from '@pdz/shared/layout/page-sections/page-sections.component';
import { WidgetComponent } from '@pdz/shared/layout/widget/widget.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { TERATYPES } from '@pdz/shared/data';
import { TypeGridComponent } from '@pdz/shared/inputs/type-grid/type-grid.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { DurationInputComponent } from '@pdz/shared/inputs/duration/duration-input.component';
import {
  SliderComponent,
  SliderTickTone,
} from '@pdz/shared/inputs/slider/slider.component';
import { TooltipPosition } from '@pdz/shared/tooltip/tooltip-placement';
import {
  ToastService,
  ToastTone,
} from '@pdz/shared/feedback/toast/toast.service';
import {
  CATCH_UP_FAILED_TOAST,
  DRAFT_FAILED_TOAST,
  SAVE_QUEUE_FAILED_TOAST,
  halfwayToast,
  organizerChangeToast,
} from '@pdz/features/league-zone/league-drafting/draft-toasts';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SortHeaderComponent } from '@pdz/shared/data/sort/sort-header.component';
import { Sort, SortDirective } from '@pdz/shared/data/sort/sort.directive';
import { FormatSelectComponent } from '@pdz/shared/dropdowns/format-select/format.component';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import {
  PokemonSearchComponent,
  PokemonSearchOption,
} from '@pdz/shared/dropdowns/pokemon-search/pokemon-search.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import {
  PokemonTypeComponent,
  PokemonTypeSize,
  PokemonTypeVariant,
} from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import {
  ChipComponent,
  ChipSize,
  ChipTone,
  ChipVariant,
} from '@pdz/shared/data/chip/chip.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { ResultBoxComponent } from '@pdz/shared/data/result-box/result-box.component';
import { DiffComponent } from '@pdz/shared/data/diff/diff.component';
import { GradeComponent } from '@pdz/shared/data/grade/grade.component';
import { GradePickerComponent } from '@pdz/shared/inputs/grade-picker/grade-picker.component';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { SaveBarComponent } from '@pdz/shared/feedback/save-bar/save-bar.component';
import {
  TeamLogoComponent,
  TeamLogoSize,
} from '@pdz/shared/images/team-logo/team-logo.component';
import { KoSide } from '@pdz/shared/widgets/ko-score/ko-graph.model';
import { KoMatchState, koMatchState } from '@pdz/shared/widgets/ko-score/ko-match';
import { KoMatchEntryComponent } from '@pdz/shared/widgets/ko-score/ko-match-entry.component';
import { KoRecapComponent } from '@pdz/shared/widgets/ko-score/ko-recap.component';
import { KoSeriesBarComponent } from '@pdz/shared/widgets/ko-score/ko-series-bar.component';
import { confirmScoreEntry } from '@pdz/shared/widgets/score-entry/score-entry-warnings-dialog.component';
import {
  LAB_ROSTERS,
  LAB_SIDE_NAMES,
  recapSamples,
  singlesSample,
} from '../ko-lab/ko-lab.fixtures';
import { CountdownComponent } from '@pdz/shared/time/countdown/countdown.component';
import { DiscordTimestampComponent } from '@pdz/shared/time/discord-timestamp/discord-timestamp.component';
import { TimeConverterComponent } from '@pdz/shared/time/time-converter/time-converter.component';

const STAT_TABLE_SAMPLES: {
  pokemon: { id: string; name: string };
  entry: StatTableEntry;
  cost: number;
  taken?: boolean;
}[] = [
  {
    pokemon: { id: 'garchomp', name: 'Garchomp' },
    cost: 18,
    taken: true,
    entry: {
      name: 'Garchomp',
      types: ['Dragon', 'Ground'],
      abilities: ['Sand Veil', 'Rough Skin'],
      baseStats: { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 },
      bst: 600,
      scores: { power: 7.2, bulk: 6.1, speed: 7.0, overall: 7.4 },
    },
  },
  {
    pokemon: { id: 'toxapex', name: 'Toxapex' },
    cost: 12,
    entry: {
      name: 'Toxapex',
      types: ['Poison', 'Water'],
      abilities: ['Merciless', 'Limber', 'Regenerator'],
      baseStats: { hp: 50, atk: 63, def: 152, spa: 53, spd: 142, spe: 35 },
      bst: 495,
      scores: { power: 2.1, bulk: 8.6, speed: 1.2, overall: 5.3 },
    },
  },
  {
    pokemon: { id: 'dragapult', name: 'Dragapult' },
    cost: 17,
    entry: {
      name: 'Dragapult',
      types: ['Dragon', 'Ghost'],
      abilities: ['Clear Body', 'Infiltrator', 'Cursed Body'],
      baseStats: { hp: 88, atk: 120, def: 75, spa: 100, spd: 75, spe: 142 },
      bst: 600,
      scores: { power: 7.0, bulk: 4.5, speed: 9.3, overall: 7.1 },
    },
  },
  {
    pokemon: { id: 'amoonguss', name: 'Amoonguss' },
    cost: 8,
    entry: {
      name: 'Amoonguss',
      types: ['Grass', 'Poison'],
      abilities: ['Effect Spore', 'Regenerator'],
      baseStats: { hp: 114, atk: 85, def: 70, spa: 85, spd: 80, spe: 30 },
      bst: 464,
      scores: { power: 3.4, bulk: 6.2, speed: 0.8, overall: 4.0 },
    },
  },
];

const THEME_ATTR = 'pdz-theme';
const MODE_ATTR = 'pdz-theme-mode';

@Component({
  selector: 'pdz-debug-components',
  imports: [
    ButtonComponent,
    IconComponent,
    FieldComponent,
    FormatSelectComponent,
    RulesetSelectComponent,
    PokemonSearchComponent,
    InputDirective,
    FormsModule,
    ReactiveFormsModule,
    CheckComponent,
    ChoiceDirective,
    CardComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    SkeletonComponent,
    SkeletonLayoutComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    ChoiceCardsComponent,
    SetEditorComponent,
    StepperComponent,
    ChoiceCardComponent,
    PickOrderDiagramComponent,
    HelpComponent,
    DisclosureComponent,
    TabNavComponent,
    TabNavLinkComponent,
    RouterLink,
    RouterLinkActive,
    TourComponent,
    TooltipDirective,
    DialogComponent,
    WidgetComponent,
    SectionComponent,
    PageComponent,
    PageHeaderComponent,
    PageSectionsComponent,
    SlideToggleComponent,
    TypeGridComponent,
    SliderComponent,
    DurationInputComponent,
    SortDirective,
    SortHeaderComponent,
    SelectComponent,
    SelectOptionComponent,
    ChipComponent,
    PokemonTypeComponent,
    SpriteComponent,
    RosterSpritesComponent,
    RosterPatternComponent,
    SeasonMvpComponent,
    TeamRosterComponent,
    PodiumComponent,
    AchievementBadgeComponent,
    EmptyStateComponent,
    TeamComponent,
    PokemonComponent,
    MatchupComponent,
    KoMatchEntryComponent,
    KoRecapComponent,
    KoSeriesBarComponent,
    CountdownComponent,
    DiscordTimestampComponent,
    TimeConverterComponent,
    TeamLogoComponent,
    RecordComponent,
    ResultBoxComponent,
    DiffComponent,
    GradeComponent,
    GradePickerComponent,
    MeterComponent,
    SaveBarComponent,
    StatStripComponent,
    StatTableComponent,
    StatTableRowComponent,
    StatTableFootComponent,
  ],
  templateUrl: './debug-components.component.html',
  styleUrl: './debug-components.component.scss',
})
export class DebugComponentsComponent {
  protected readonly meterParts = [
    { value: 16 },
    { value: 13 },
    { value: 12, soft: true },
    { value: 18, soft: true },
  ];
  protected readonly countdownSamples = [
    { label: 'Days out', target: isoIn(3 * 24 * 60 + 240) },
    { label: 'Hours out', target: isoIn(5 * 60 + 20) },
    { label: 'Inside the hour', target: isoIn(35) },
    { label: 'Starting now', target: isoIn(-10) },
    { label: 'Already played', target: isoIn(-5 * 24 * 60) },
  ];

  protected readonly gridTypes = TERATYPES;
  protected readonly gridPicked = signal<readonly string[]>(['Fire', 'Fairy']);

  protected toggleGridType(type: string): void {
    this.gridPicked.update((picked) =>
      picked.includes(type)
        ? picked.filter((other) => other !== type)
        : [...picked, type],
    );
  }

  protected readonly converterValue = signal<string | null>(
    this.countdownSamples[0].target,
  );

  protected readonly pageTypes = [
    { type: 'hub', width: 'default 64rem', density: 'comfortable', header: 'full', pages: 'Leagues, league and tournament home, pool, tools list' },
    { type: 'index', width: 'wide 96rem', density: 'compact', header: 'compact', pages: 'Teams, standings, schedule, trades, results, lists' },
    { type: 'detail', width: 'default 64rem', density: 'comfortable', header: 'full', pages: 'One team, matchup, rules, settings sections, draft and score forms' },
    { type: 'workspace', width: 'full, fills the height', density: 'compact', header: 'compact', pages: 'Planner, drafting room, tier list and its editor, stage builder' },
    { type: 'tool', width: 'default 64rem', density: 'compact', header: 'full', pages: 'Quick draft, random draft, wheel, time converter' },
    { type: 'form', width: 'narrow 40rem', density: 'comfortable', header: 'full', pages: 'Create league or tournament, sign up, organizers, rules editor' },
    { type: 'dashboard', width: 'wide 96rem', density: 'compact', header: 'full', pages: 'Draft page, matchup breakdowns, draft stats, replay analyzer, Pokémon search' },
  ];
  protected readonly statTableSort = signal<StatTableSort>({
    active: 'spe',
    direction: 'desc',
  });
  protected readonly statTableRows = computed(() => {
    const { active, direction } = this.statTableSort();
    const mult = direction === 'asc' ? 1 : -1;
    const value = (row: (typeof STAT_TABLE_SAMPLES)[number]) =>
      active === 'name'
        ? row.entry.name
        : active === 'cost'
          ? row.cost
          : (statTableValue(row.entry, active as StatTableKey) ?? -1);
    return [...STAT_TABLE_SAMPLES].sort((a, b) => {
      const aValue = value(a);
      const bValue = value(b);
      return (aValue < bValue ? -1 : aValue > bValue ? 1 : 0) * mult;
    });
  });
  protected readonly statTableEntries = STAT_TABLE_SAMPLES.map(
    (row) => row.entry,
  );
  protected sortStatTable(key: string): void {
    this.statTableSort.update((sort) => ({
      active: key,
      direction:
        sort.active === key
          ? sort.direction === 'asc'
            ? 'desc'
            : 'asc'
          : key === 'name'
            ? 'asc'
            : 'desc',
    }));
  }
  protected readonly pickedGrade = signal<number | null>(3);

  protected readonly gradeScale = Array.from(
    { length: 6 },
    (_, index) => 5 - index,
  );

  protected readonly tourStep = signal<number | null>(null);
  protected readonly tourSteps: readonly TourStep[] = [
    {
      target: 'gallery-start',
      title: 'First Stop',
      text: 'The ring marks what the card is about.',
    },
    {
      target: 'gallery-chip',
      title: 'Second Stop',
      text: 'Back, Next and End Tour are always here.',
    },
    {
      target: 'gallery-missing',
      title: 'Missing Target',
      text: 'Nothing is marked, so the card is centered.',
    },
  ];

  protected readonly spriteBasic = { id: 'charizard', name: 'Charizard' };
  protected readonly spriteSizes: SpriteSize[] = ['xs', 'sm', 'md', 'lg', 'xl'];
  protected readonly nestTeams = [
    { name: 'Ruin Valley Ravagers', coach: 'Cal' },
    { name: 'Tidepool Tyrants', coach: 'Mira' },
    { name: 'Neon Nightshades', coach: 'Jett' },
    { name: 'Granite Gale', coach: 'Oak' },
  ];
  protected readonly versusTeams = [
    [
      { id: 'tyranitar', name: 'Tyranitar' },
      { id: 'rotomheat', name: 'Rotom-Heat' },
      { id: 'klefki', name: 'Klefki' },
      { id: 'starmie', name: 'Starmie' },
    ],
    [
      { id: 'gholdengo', name: 'Gholdengo' },
      { id: 'houndoom', name: 'Houndoom' },
      { id: 'samurott', name: 'Samurott' },
      { id: 'torterra', name: 'Torterra' },
    ],
  ];
  protected readonly spriteShiny = {
    id: 'charizard',
    name: 'Charizard',
    shiny: true,
  };
  protected readonly photoTeam = [
    { id: 'garchomp', name: 'Garchomp' },
    { id: 'rotomheat', name: 'Rotom-Heat' },
    { id: 'sableye', name: 'Sableye' },
    { id: 'hawlucha', name: 'Hawlucha' },
    { id: 'florges', name: 'Florges' },
    { id: 'skarmory', name: 'Skarmory' },
    { id: 'toxapex', name: 'Toxapex' },
    { id: 'weavile', name: 'Weavile' },
    { id: 'amoonguss', name: 'Amoonguss' },
    { id: 'kingambit', name: 'Kingambit' },
    { id: 'clefable', name: 'Clefable' },
    { id: 'gholdengo', name: 'Gholdengo' },
    { id: 'corviknight', name: 'Corviknight' },
    { id: 'tinglu', name: 'Ting-Lu' },
    { id: 'dragapult', name: 'Dragapult' },
    { id: 'rillaboom', name: 'Rillaboom' },
    { id: 'volcarona', name: 'Volcarona' },
    { id: 'greattusk', name: 'Great Tusk' },
    { id: 'primarina', name: 'Primarina' },
  ];
  protected readonly lockupCaptain = {
    id: 'garchomp',
    name: 'Garchomp',
    capt: { tera: ['Steel', 'Fire'] },
  };
  protected readonly lockupShiny = {
    id: 'kingambit',
    name: 'Kingambit',
    shiny: true,
    capt: { z: [], dmax: true },
  };
  protected readonly lockupLong = {
    id: 'urshifurapidstrike',
    name: 'Urshifu-Rapid-Strike-Gmax With A Long Name',
  };
  protected readonly rosterStatesSample: (SpriteState | null)[] = [
    null,
    'fainted',
    null,
    'benched',
    null,
    'benched',
    'fainted',
    'benched',
    null,
    'benched',
  ];
  protected readonly mvpTypes = ['Dragon', 'Ground'];
  protected readonly mvpStats = [
    { label: 'Games', value: 4 },
    { label: 'Fainted', value: 2 },
    { label: 'KOs/Game', value: '2.3' },
    { label: 'Team KOs', value: '39%' },
  ];
  protected readonly leagueRoster: TeamRosterLine[] = this.photoTeam
    .slice(0, 6)
    .map((pokemon, index) => ({
      pokemon,
      brought: 4 - (index % 3),
      kills: [9, 3, 0, 5, 1, 2][index],
      deaths: [2, 3, 1, 4, 2, 3][index],
      cost: 18 - index * 2,
      types: index === 0 ? this.mvpTypes : [],
      offList: index === 5,
    }));
  protected readonly draftRoster: TeamRosterLine[] = this.photoTeam
    .slice(0, 6)
    .map((pokemon, index) => ({
      pokemon,
      brought: 4 - (index % 3),
      kills: [7, 3, 0, 5, 1, 2][index],
      indirect: [2, 0, 1, 0, 0, 1][index],
      deaths: [2, 3, 1, 4, 2, 3][index],
    }));
  protected readonly photoCounts = [12, 8, 5, 13, 10, 14].map((count) =>
    this.photoTeam.slice(0, count),
  );
  protected readonly pageSectionFrames = (['wide', 'narrow'] as const).map(
    (width) => ({
      width,
      sections: [
        ['Kanto', 12],
        ['Johto', 10],
        ['Hoenn', 12],
        ['Sinnoh', 8],
        ['Unova', 14],
      ].map(
        ([label, count]): PageSection => ({
          id: `demo-${width}-${String(label).toLowerCase()}`,
          label: String(label),
          count: Number(count),
        }),
      ),
    }),
  );
  protected readonly podiumPlaces: PodiumPlace[] = [
    {
      name: 'Inglorious Surfers',
      coach: 'aaronmarshall',
      wins: 9,
      losses: 2,
      pokemon: this.photoTeam.slice(0, 3),
      logo: 'https://play.pokemonshowdown.com/sprites/trainers/cynthia.png',
    },
    {
      name: 'Viridian Vipers',
      coach: 'misty',
      wins: 8,
      losses: 3,
      pokemon: this.photoTeam.slice(9, 12),
    },
    {
      name: 'Neon Nightshades With A Long Name',
      coach: 'brock',
      wins: 7,
      losses: 4,
      pokemon: [this.photoTeam[4]],
    },
  ];
  protected readonly teamLogoSample =
    'https://play.pokemonshowdown.com/sprites/trainers/cynthia.png';
  protected readonly matchupHero: { team1: MatchupTeam; team2: MatchupTeam } = {
    team1: {
      name: 'Inglorious Surfers',
      coach: 'aaronmarshall',
      you: true,
      score: 4,
      result: 'win',
      link: ['.'],
      pokemon: this.photoTeam.slice(0, 10),
    },
    team2: {
      name: 'Viridian Vipers',
      coach: 'misty',
      logo: this.teamLogoSample,
      score: 2,
      result: 'loss',
      link: ['.'],
      pokemon: [
        { id: 'dragonite', name: 'Dragonite' },
        { id: 'pelipper', name: 'Pelipper' },
        { id: 'barraskewda', name: 'Barraskewda' },
        { id: 'ferrothorn', name: 'Ferrothorn' },
        { id: 'heatran', name: 'Heatran' },
        { id: 'tapulele', name: 'Tapu Lele' },
        { id: 'excadrill', name: 'Excadrill' },
        { id: 'blissey', name: 'Blissey' },
        { id: 'zapdos', name: 'Zapdos' },
        { id: 'scizor', name: 'Scizor' },
      ],
    },
  };
  protected readonly matchupUpcoming: { team1: MatchupTeam; team2: MatchupTeam } = {
    team1: { ...this.matchupHero.team1, score: null, result: null },
    team2: {
      name: 'Neon Nightshades',
      coach: 'brock',
      link: ['.'],
      pokemon: this.matchupHero.team2.pokemon?.slice(0, 8),
    },
  };
  protected readonly matchupPending: { team1: MatchupTeam; team2: MatchupTeam } = {
    team1: { name: 'Viridian Vipers', coach: 'misty', logo: this.teamLogoSample },
    team2: { name: 'Winner of QF 2', pending: true, selectable: true },
  };
  protected readonly matchupPlaces: { team1: MatchupTeam; team2: MatchupTeam } = {
    team1: { name: 'Kanto Group · 1st', coach: 'Now: Viridian Vipers', pending: true },
    team2: { name: 'Johto Group · 4th', coach: 'Now: Neon Nightshades', pending: true },
  };
  protected readonly podiumPlacesNoActors = this.podiumPlaces.map(
    (place) => ({ ...place, pokemon: null }),
  );
  protected readonly achievementRarities: (AchievementRarity | null)[] = [
    ...RARITY_ORDER,
    null,
  ];
  protected readonly podiumPlacesNoRecords = this.podiumPlaces.map(
    (place) => ({ ...place, wins: null, losses: null, draws: null }),
  );
  protected readonly photoDrafting = [
    { id: 'dragonite', name: 'Dragonite' },
    { id: 'swampert', name: 'Swampert' },
    { id: 'tauros', name: 'Tauros' },
  ];
  protected readonly spriteBordered = { id: 'greninja', name: 'Greninja' };
  protected readonly spriteFormes = {
    id: 'charizard',
    name: 'Charizard',
    draftFormes: [
      { id: 'charizardmegax', name: 'Mega Charizard X' },
      { id: 'charizardmegay', name: 'Mega Charizard Y' },
      { id: 'charizardgmax', name: 'Charizard-Gmax' },
    ],
  };
  protected readonly spriteUnreleased = {
    id: 'magearnaoriginalmega',
    name: 'Mega Magearna-Original',
  };
  protected readonly spriteUnknown = { id: 'notapokemon', name: 'Unknown' };
  protected readonly sliderPlain = signal(48);
  protected readonly demoSet = signal(
    createSet({
      id: 'garchomp',
      item: 'choicescarf',
      ability: 'roughskin',
      nature: 'Jolly',
      teraType: 'Steel',
      evs: { hp: 4, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 },
      moves: ['earthquake', 'outrage'],
    }),
  );
  protected readonly demoRules = getStatSystem('evs');
  protected readonly demoBase = {
    hp: 108,
    atk: 130,
    def: 95,
    spa: 80,
    spd: 85,
    spe: 102,
  };
  protected readonly demoItems = [
    {
      label: null,
      options: [
        { id: 'choicescarf', name: 'Choice Scarf' },
        { id: 'leftovers', name: 'Leftovers' },
      ],
    },
  ];
  protected readonly demoAbilities = [
    {
      label: null,
      options: [
        { id: 'roughskin', name: 'Rough Skin' },
        { id: 'sandveil', name: 'Sand Veil' },
      ],
    },
  ];
  protected readonly demoMoves = [
    {
      label: null,
      options: [
        { id: 'earthquake', name: 'Earthquake', type: 'Ground', note: '100' },
        { id: 'outrage', name: 'Outrage', type: 'Dragon', note: '120' },
        { id: 'stoneedge', name: 'Stone Edge', type: 'Rock', note: '100' },
      ],
    },
  ];
  protected readonly durationValue = signal(5400);
  protected readonly sliderTicked = signal(6);
  protected readonly sliderDense = signal(32);
  protected readonly sliderToned = signal(4);
  protected readonly sliderSnapped = signal(12);
  protected readonly sliderSnaps = [0, 4, 12, 28, 60, 124, 252];
  protected readonly sliderTones: SliderTickTone[] = [
    'bad',
    'bad',
    'neutral',
    'neutral',
    'good',
    'neutral',
    'neutral',
    'good',
    'bad',
  ];
  protected readonly spriteDisabled = signal(false);
  protected readonly spriteFormeIndex = signal(0);

  readonly variants: ButtonVariant[] = [
    'filled',
    'tonal',
    'outlined',
    'ghost',
    'link',
  ];
  readonly colors: ButtonColor[] = [
    'primary',
    'secondary',
    'neutral',
    'danger',
    'success',
  ];
  readonly sizes: ButtonSize[] = ['xs', 'sm', 'md', 'lg'];
  readonly themes = ['classic', 'classic-reverse', 'fern', 'shiny', 'sunset'];

  readonly tableRows = [
    { name: 'Iron Valiant', brought: 9, kills: 14, deaths: 6, kdr: '2.33' },
    { name: 'Great Tusk', brought: 11, kills: 8, deaths: 9, kdr: '0.89' },
    { name: 'Gholdengo', brought: 7, kills: 111, deaths: 3, kdr: '37.00' },
    { name: 'Dragapult', brought: 12, kills: 21, deaths: 11, kdr: '1.91' },
  ];

  readonly tableDensities = ['comfortable', 'compact'];
  readonly chipSizes: ChipSize[] = ['xs', 'sm', 'md'];
  readonly skeletonLayouts: SkeletonLayout[] = [
    'list',
    'table',
    'cards',
    'form',
    'text',
    'board',
    'chart',
  ];

  readonly sortState = signal<Sort>({ active: 'kills', direction: 'desc' });

  readonly sortedTableRows = computed(() => {
    const { active, direction } = this.sortState();
    if (!direction) return this.tableRows;

    const factor = direction === 'asc' ? 1 : -1;
    return [...this.tableRows].sort((a, b) => {
      if (active === 'name') return a.name.localeCompare(b.name) * factor;
      if (active === 'kdr')
        return (Number(a.kdr) - Number(b.kdr)) * factor;
      const key = active as 'brought' | 'kills' | 'deaths';
      return (a[key] - b[key]) * factor;
    });
  });

  readonly tableTotals = {
    brought: 39,
    kills: 154,
    deaths: 29,
  };

  readonly tableRowsLong = [
    ...this.tableRows,
    ...this.tableRows,
    ...this.tableRows,
  ];

  reportMode = signal<unknown>('standard');
  draftPace = signal<string | null>('slow');
  winner = signal<unknown>('side1');
  secondOpen = signal(true);
  abilities = signal(true);

  theme = signal('classic');
  mode = signal<'light' | 'dark'>('light');
  loadingDemo = signal(false);

  constructor() {
    const root = document.documentElement;
    const previous = {
      theme: root.getAttribute(THEME_ATTR),
      mode: root.getAttribute(MODE_ATTR),
    };

    effect(() => {
      root.setAttribute(THEME_ATTR, this.theme());
      root.setAttribute(MODE_ATTR, this.mode());
    });

    inject(DestroyRef).onDestroy(() => {
      this.restore(root, THEME_ATTR, previous.theme);
      this.restore(root, MODE_ATTR, previous.mode);
    });
  }

  private restore(root: HTMLElement, attr: string, value: string | null) {
    if (value === null) {
      root.removeAttribute(attr);
    } else {
      root.setAttribute(attr, value);
    }
  }

  readonly requiredCtrl = new FormControl('', Validators.required);

  touchRequired() {
    this.requiredCtrl.markAsTouched();
  }

  readonly tierSearchOptions$ = new BehaviorSubject<PokemonSearchOption[]>(
    [
      { tier: '20 Points', cost: 20, names: ['Garchomp', 'Rillaboom', 'Incineroar', 'Dragapult', 'Gholdengo'] },
      { tier: 'A Tier', cost: 15, names: ['Toxapex', 'Tyranitar', 'Excadrill', 'Clefable'] },
      { tier: 'B Tier', cost: 9, names: ['Amoonguss', 'Azumarill', 'Gengar', 'Scizor', 'Rotom'] },
      { tier: 'C Tier', cost: 4, names: ['Snorlax', 'Umbreon', 'Arcanine', 'Lapras', 'Gyarados', 'Machamp', 'Starmie'] },
    ].flatMap(({ tier, cost, names }) =>
      names.map((name) => ({ id: name.toLowerCase(), name, tier, cost })),
    ),
  );

  readonly selectValue = signal<unknown>('ou');

  readonly selectOptions = [
    { value: 'ou', label: 'OU' },
    { value: 'uu', label: 'UU' },
    { value: 'ru', label: 'RU' },
    { value: 'nu', label: 'NU' },
  ];

  readonly searchableOptions = [
    {
      group: 'Fire',
      value: 'charizard',
      label: 'Charizard',
      description: 'Fire · Flying',
    },
    {
      group: 'Fire',
      value: 'arcanine',
      label: 'Arcanine',
      description: 'Fire',
    },
    {
      group: 'Water',
      value: 'blastoise',
      label: 'Blastoise',
      description: 'Water',
    },
    {
      group: 'Water',
      value: 'gyarados',
      label: 'Gyarados',
      description: 'Water · Flying',
    },
    {
      group: 'Grass',
      value: 'venusaur',
      label: 'Venusaur',
      description: 'Grass · Poison',
    },
    {
      group: 'Grass',
      value: 'sceptile',
      label: 'Sceptile',
      description: 'Grass',
    },
  ];

  readonly chipTones: ChipTone[] = [
    'neutral',
    'primary',
    'secondary',
    'success',
    'warning',
    'danger',
    'info',
  ];
  readonly chipVariants: ChipVariant[] = ['soft', 'solid', 'outline'];

  readonly typeSizes: PokemonTypeSize[] = ['xs', 'sm', 'md', 'lg', 'xl'];
  readonly typeVariants: PokemonTypeVariant[] = ['solid', 'soft', 'outline'];
  readonly sampleTypes = [
    'Fire',
    'Water',
    'Grass',
    'Fighting',
    'Ghost',
    'Steel',
    'Stellar',
  ];
  readonly selectedType = signal('Fire');

  private readonly allChips = ['Stealth Rock', 'Spikes', 'Toxic'];
  readonly demoChips = signal(this.allChips);
  readonly activeChip = signal<string | null>(null);

  dropChip(chip: string) {
    this.demoChips.update((chips) => chips.filter((c) => c !== chip));
  }

  resetChips() {
    this.demoChips.set(this.allChips);
  }

  readonly selectedCard = signal('swiss');

  readonly selectableCards = [
    { id: 'swiss', name: 'Swiss', detail: 'Pairs on record, no elimination.' },
    { id: 'rr', name: 'Round robin', detail: 'Everyone plays everyone.' },
    { id: 'single', name: 'Single elim', detail: 'One loss and you are out.' },
  ];

  readonly elevationRoles = [
    'inset',
    'ground',
    'raised',
    'raised-high',
    'overlay',
    'floating',
  ];
  readonly tones: CardTone[] = ['raised', 'raised-high'];
  readonly logoSizes: TeamLogoSize[] = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'];
  readonly cardColors: CardColor[] = ['danger', 'warning', 'info', 'success'];
  readonly paddings: CardPadding[] = ['none', 'sm', 'md', 'lg'];

  indeterminate = true;

  setIndeterminate(el: HTMLInputElement) {
    el.indeterminate = this.indeterminate;
  }

  toggleLoading() {
    this.loadingDemo.update((v) => !v);
  }

  private readonly toast = inject(ToastService);

  readonly toastTones: { tone: ToastTone; label: string }[] = [
    { tone: 'success', label: 'Success' },
    { tone: 'error', label: 'Error' },
    { tone: 'warning', label: 'Warning' },
    { tone: 'info', label: 'Info' },
  ];

  readonly draftToasts: { label: string; tone: ToastTone; message: string }[] =
    [
      {
        label: 'Halfway Reminder',
        tone: 'warning',
        message: halfwayToast(150_000),
      },
      {
        label: 'Organizer Swapped a Pick',
        tone: 'info',
        message: organizerChangeToast({
          teamName: 'Vermilion Volts',
          round: 2,
          previous: { name: 'Garchomp' },
          pokemon: { name: 'Dragapult' },
        }),
      },
      {
        label: 'Organizer Set a Pick',
        tone: 'info',
        message: organizerChangeToast({
          teamName: 'Vermilion Volts',
          round: 4,
          pokemon: { name: 'Kingambit' },
        }),
      },
      {
        label: 'Organizer Cleared a Pick',
        tone: 'warning',
        message: organizerChangeToast({
          teamName: 'Vermilion Volts',
          previous: { name: 'Garchomp' },
        }),
      },
      {
        label: 'Organizer Changed a Hidden Pick',
        tone: 'info',
        message: organizerChangeToast({
          teamName: 'Vermilion Volts',
          round: 1,
          pokemon: { name: 'Dragapult' },
          picksHidden: true,
        }),
      },
      { label: 'Draft Failed', tone: 'error', message: DRAFT_FAILED_TOAST },
      { label: 'Save Queue Failed', tone: 'error', message: SAVE_QUEUE_FAILED_TOAST },
      {
        label: 'Catch-Up Failed',
        tone: 'error',
        message: CATCH_UP_FAILED_TOAST,
      },
    ];

  fireToast(tone: ToastTone) {
    this.toast.show({ tone, message: TOAST_SAMPLES[tone] });
  }

  fireDraftToast(toast: { tone: ToastTone; message: string }) {
    this.toast.show({ tone: toast.tone, message: toast.message });
  }

  fireWithTitle() {
    this.toast.success('Trade with Team Rocket is now pending approval.', {
      title: 'Trade submitted',
    });
  }

  fireWithAction() {
    this.toast.warning('Gholdengo was removed from your draft.', {
      title: 'Pick removed',
      action: { label: 'Undo', run: () => this.toast.info('Pick restored.') },
    });
  }

  fireSticky() {
    this.toast.error(
      'Could not reach the server. Your changes were not saved.',
      {
        title: 'Save failed',
        duration: 0,
        action: { label: 'Retry', run: () => this.toast.success('Saved.') },
      },
    );
  }

  fireUndismissable() {
    this.toast.info('Syncing standings…', { dismissible: false });
  }

  fireBurst() {
    for (let i = 1; i <= 6; i++) {
      this.toast.info(`Queued notification ${i} of 6.`, { duration: 6000 });
    }
  }

  clearToasts() {
    this.toast.clear();
  }

  readonly badgeTones: BadgeTone[] = [
    'neutral',
    'primary',
    'success',
    'warning',
    'danger',
    'info',
  ];
  readonly badgeVariants: BadgeVariant[] = ['solid', 'soft', 'outline'];

  readonly plannerTab = signal(0);

  private readonly dialogs = inject(DialogService);

  readonly generations = ['Gen 7', 'Gen 8', 'Gen 9'];
  readonly generation = signal<string | undefined>(undefined);

  readonly formats = [
    { id: 'singles', name: 'Singles', group: 'Battle style' },
    { id: 'doubles', name: 'Doubles', group: 'Battle style' },
    { id: 'vgc', name: 'VGC', group: 'Battle style', disabled: true },
    { id: 'snake', name: 'Snake', group: 'Draft style' },
    { id: 'auction', name: 'Auction', group: 'Draft style' },
  ];
  readonly format = signal<string | undefined>('doubles');

  readonly rulesets = ['Standard', 'No restricted', 'Anything goes'];
  readonly rulesetCtrl = new FormControl<string | null>(
    null,
    Validators.required,
  );

  readonly mon = signal<string | undefined>(undefined);
  readonly manyOptions = [
    'Iron Valiant',
    'Great Tusk',
    'Gholdengo',
    'Dragapult',
    'Kingambit',
    'Landorus-Therian',
    'Rotom-Wash',
    'Ting-Lu',
    'Zamazenta',
    'Ogerpon',
    'Rillaboom',
    'Urshifu',
    'Volcarona',
    'Garganacl',
    'Corviknight',
  ];

  readonly dialogSizes: DialogSize[] = ['sm', 'md', 'lg', 'full'];
  readonly sizeDialogOpen = signal(false);
  readonly sheetOpen = signal(false);
  readonly lockedDialogOpen = signal(false);
  readonly dialogSize = signal<DialogSize>('md');
  readonly dialogResult = signal('—');
  readonly dialogFormat = signal<string | undefined>(undefined);

  openSize(size: DialogSize) {
    this.dialogSize.set(size);
    this.sizeDialogOpen.set(true);
  }

  toastFromOpenDialog() {
    this.toast.success('Saved while the dialog is still open.');
  }

  openLocked() {
    this.lockedDialogOpen.set(true);
  }

  async openConfirm() {
    const ok = await this.dialogs.confirm('Reset the draft board?', {
      message: 'Every pick is cleared. This cannot be undone.',
      confirmLabel: 'Reset',
    });
    this.dialogResult.set(ok ? 'confirmed' : 'cancelled');
  }

  async openDestructive() {
    const ok = await this.dialogs.confirm('Delete this tournament?', {
      message: 'Its sign-ups, pools and settings go with it.',
      confirmLabel: 'Delete Tournament',
      confirmColor: 'danger',
      confirmPhrase: 'Spring Cup',
    });
    this.dialogResult.set(ok ? 'deleted' : 'cancelled');
  }

  async openChoice() {
    const choice = await this.dialogs.choose('Lock in your auto-picks?', {
      message: "Auto-pick only uses picks you've locked in.",
      choices: [
        { value: 'stay', label: 'Keep Editing' },
        { value: 'discard', label: 'Discard', color: 'danger' },
        { value: 'lock', label: 'Lock In', color: 'primary', variant: 'filled' },
      ],
    });
    this.dialogResult.set(choice ?? 'dismissed');
  }

  async openToastFromDialog() {
    const ok = await this.dialogs.confirm('Save these settings?', {
      message:
        'Confirm, and a toast fires while the dialog is still closing — it must land above the backdrop.',
      confirmLabel: 'Save',
    });
    if (ok) this.toast.success('Settings saved.');
    this.dialogResult.set(ok ? 'saved' : 'cancelled');
  }

  readonly tooltipPositions: TooltipPosition[] = [
    'above',
    'below',
    'before',
    'after',
    'left',
    'right',
  ];

  readonly tooltipLong =
    'Picks lock once the draft starts. Ask the host to unlock the board if you still need to swap something out.';

  readonly tooltipMultiline =
    'Fire, Water, Grass\nElectric, Psychic, Dark\nSteel, Fairy';

  readonly tooltipActions = [
    { icon: 'undo', label: 'Undo', tip: 'Undo (Ctrl+Z)' },
    { icon: 'redo', label: 'Redo', tip: 'Redo (Ctrl+Y)' },
    { icon: 'save', label: 'Save', tip: 'Save changes (Ctrl+S)' },
    { icon: 'delete', label: 'Delete Tier', tip: 'Delete tier' },
  ];

  readonly tooltipDialogOpen = signal(false);

  readonly koSideNames = LAB_SIDE_NAMES;

  readonly koRosters = LAB_ROSTERS;

  readonly koRecaps = recapSamples();

  readonly koTeamLinks = signal<Record<KoSide, string> | null>({
    side1: '',
    side2: '',
  });
  readonly koState = signal<KoMatchState>(
    koMatchState(singlesSample().sheets, singlesSample().games),
  );

  openScoreEntryChecks(): void {
    confirmScoreEntry(this.dialogs, [
      {
        where: 'Game 2',
        messages: [
          'Alolan Exiles played 4 Pokémon, Rocket Grunts played 3.',
          '2 fainted Pokémon have no KO arrow.',
        ],
      },
      {
        where: 'Match result',
        messages: [
          'Rocket Grunts is set as the winner but has the lower score.',
        ],
      },
    ]);
  }

  readonly manyTabs = [
    'Overview',
    'Roster',
    'Trades',
    'Schedule',
    'Standings',
    'Statistics',
    'Draft board',
    'Power rankings',
    'Chat',
    'Settings',
  ];
}

const TOAST_SAMPLES: Record<string, string> = {
  success: 'Draft saved.',
  error: 'Could not save your draft.',
  warning: 'Two picks are over the point limit.',
  info: 'Standings refresh every five minutes.',
};

function isoIn(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}
