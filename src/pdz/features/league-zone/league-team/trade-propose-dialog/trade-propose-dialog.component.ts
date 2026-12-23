import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { TierListService } from '@pdz/features/tier-lists/tier-list.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import {
  PokemonSearchComponent,
  PokemonSearchOption,
} from '@pdz/shared/dropdowns/pokemon-search/pokemon-search.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { BehaviorSubject, catchError, forkJoin, of } from 'rxjs';

export interface TradeProposeDialogData {
  teamId: string;
  teamName: string;
  roster: League.LeaguePokemon[];
  rosterCost: number;
  pointTotal?: number;
}

export interface TradeProposeDialogResult {
  send: { id: string; tera: boolean }[];
  receive: { id: string; tera: boolean }[];
  partnerId?: string;
  roundIndex: number;
}

type TradeOption = PokemonSearchOption & { cost: number; tier: string };

type Partner = {
  id: string;
  name: string;
  coachName: string;
  roster: TradeOption[];
};

const FREE_AGENTS = 'free-agents';

const DEFAULT_SETTINGS: League.TradeSettings = {
  teams: true,
  freeAgents: true,
  approvedBy: 'organizers',
};

const sumCost = (options: TradeOption[]) =>
  options.reduce((total, pokemon) => total + pokemon.cost, 0);

@Component({
  selector: 'pdz-trade-propose-dialog',
  imports: [
    ButtonComponent,
    IconComponent,
    SkeletonLayoutComponent,
    NgTemplateOutlet,
    PokemonSearchComponent,
    PokemonComponent,
    FieldComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  templateUrl: './trade-propose-dialog.component.html',
  styleUrl: './trade-propose-dialog.component.scss',
})
export class TradeProposeDialogComponent implements OnInit {
  private readonly tierListService = inject(TierListService);
  private readonly leagueService = inject(LeagueZoneService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly ref = inject(
    DialogRef,
  ) as DialogRef<TradeProposeDialogResult>;
  readonly data = inject<TradeProposeDialogData>(DIALOG_DATA);

  readonly loading = signal(true);
  readonly loadError = signal('');

  readonly sendOptions$ = new BehaviorSubject<DraftPokemon[]>([]);
  readonly receiveOptions$ = new BehaviorSubject<DraftPokemon[]>([]);

  readonly freeAgentsValue = FREE_AGENTS;
  readonly partners = signal<Partner[]>([]);
  readonly partnerId = signal('');
  readonly rounds = signal<{ index: number; name: string }[]>([]);
  readonly roundIndex = signal(0);
  readonly settings = signal(DEFAULT_SETTINGS);

  readonly partner = computed(
    () => this.partners().find((team) => team.id === this.partnerId()) ?? null,
  );
  readonly canChoosePartner = computed(() => this.partners().length > 0);
  readonly coachesDecide = computed(
    () => this.settings().approvedBy === 'coaches',
  );
  readonly outcome = computed(() => {
    const partner = this.partner();
    const round = this.rounds().find(
      ({ index }) => index === this.roundIndex(),
    )?.name;
    const takes = round ? `Takes effect in ${round}` : 'Takes effect';
    if (this.coachesDecide())
      return partner ? `${takes} once ${partner.name} agrees.` : `${takes}.`;
    return partner
      ? `${takes} once ${partner.name} agrees and an organizer approves it.`
      : `${takes} once an organizer approves it.`;
  });

  readonly send = signal<TradeOption[]>([]);
  readonly receive = signal<TradeOption[]>([]);

  private readonly roster = signal<TradeOption[]>([]);
  private readonly freeAgents = signal<TradeOption[]>([]);
  private readonly available = computed(() => {
    if (this.partnerId() === FREE_AGENTS) return this.freeAgents();
    return this.partner()?.roster ?? [];
  });

  readonly sendCost = computed(() => sumCost(this.send()));
  readonly receiveCost = computed(() => sumCost(this.receive()));
  readonly costDelta = computed(() => this.receiveCost() - this.sendCost());
  readonly newRosterCost = computed(
    () => this.data.rosterCost + this.costDelta(),
  );
  readonly overBudget = computed(
    () =>
      this.data.pointTotal !== undefined &&
      this.newRosterCost() > this.data.pointTotal,
  );
  readonly canSubmit = computed(
    () =>
      !this.loading() &&
      !!this.partnerId() &&
      (this.send().length > 0 || this.receive().length > 0),
  );

  constructor() {
    effect(() => {
      const sent = new Set(this.send().map((p) => p.id));
      const received = new Set(this.receive().map((p) => p.id));
      this.sendOptions$.next(this.roster().filter((p) => !sent.has(p.id)));
      this.receiveOptions$.next(
        this.available().filter((p) => !received.has(p.id)),
      );
    });
  }

  ngOnInit(): void {
    forkJoin({
      tierList: this.tierListService
        .getTierList()
        .pipe(catchError(() => of(null))),
      teams: this.leagueService
        .getTournamentTeams()
        .pipe(catchError(() => of(null))),
      trades: this.leagueService.getTrades().pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ tierList, teams, trades }) => {
        if (!tierList || !teams || !trades) {
          this.loadError.set('Could not load the tier list and teams.');
          this.loading.set(false);
          return;
        }

        const costById = new Map<string, { cost: number; tier: string }>();
        const ownPoolSlug =
          teams.teams.find((team) => team.id === this.data.teamId)?.pool
            ?.poolSlug ?? null;
        const poolTeams = teams.teams.filter(
          (team) => (team.pool?.poolSlug ?? null) === ownPoolSlug,
        );
        const drafted = new Set(
          poolTeams.flatMap((team) => team.roster.map((p) => p.id)),
        );

        const freeAgents: TradeOption[] = [];
        for (const tier of tierList.tierList) {
          const cost = tier.cost ?? 0;
          for (const pokemon of tier.pokemon) {
            costById.set(pokemon.id, { cost, tier: tier.name });
            if (pokemon.draftBanned || drafted.has(pokemon.id)) continue;
            freeAgents.push({
              id: pokemon.id,
              name: pokemon.name,
              cost,
              tier: tier.name,
            });
          }
        }

        const toOptions = (
          roster: { id: string; name: string; cost?: number; tier?: string }[],
        ): TradeOption[] =>
          roster
            .map((pokemon) => ({
              id: pokemon.id,
              name: pokemon.name,
              cost: costById.get(pokemon.id)?.cost ?? pokemon.cost ?? 0,
              tier: costById.get(pokemon.id)?.tier ?? pokemon.tier ?? '—',
            }))
            .sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name));

        const settings = trades.settings ?? DEFAULT_SETTINGS;
        const current = Math.max(trades.currentRoundIndex, 0);
        this.settings.set(settings);
        this.rounds.set(
          trades.rounds
            .map(({ name }, index) => ({ index, name }))
            .slice(current),
        );
        this.roundIndex.set(current);
        this.partners.set(
          settings.teams
            ? poolTeams
                .filter(
                  (team) =>
                    team.id !== this.data.teamId && team.status !== 'dropped',
                )
                .map((team) => ({
                  id: team.id,
                  name: team.teamName,
                  coachName: team.coachName,
                  roster: toOptions(team.roster),
                }))
                .sort((a, b) => a.name.localeCompare(b.name))
            : [],
        );
        this.partnerId.set(settings.freeAgents ? FREE_AGENTS : '');
        this.roster.set(toOptions(this.data.roster));
        this.freeAgents.set(freeAgents);
        this.loading.set(false);
      });
  }

  setPartner(partnerId: string): void {
    if (partnerId === this.partnerId()) return;
    this.partnerId.set(partnerId);
    this.receive.set([]);
  }

  addSend(option: DraftPokemon): void {
    const match = this.roster().find((p) => p.id === option.id);
    if (!match || this.send().some((p) => p.id === option.id)) return;
    this.send.update((list) => [...list, match]);
  }

  addReceive(option: DraftPokemon): void {
    const match = this.available().find((p) => p.id === option.id);
    if (!match || this.receive().some((p) => p.id === option.id)) return;
    this.receive.update((list) => [...list, match]);
  }

  remove(side: 'team1' | 'team2', id: string): void {
    const list = side === 'team1' ? this.send : this.receive;
    list.update((picks) => picks.filter((p) => p.id !== id));
  }

  onSubmit(): void {
    if (!this.canSubmit()) return;
    this.ref.close({
      send: this.send().map((p) => ({ id: p.id, tera: false })),
      receive: this.receive().map((p) => ({ id: p.id, tera: false })),
      partnerId: this.partner()?.id,
      roundIndex: this.roundIndex(),
    });
  }
}
