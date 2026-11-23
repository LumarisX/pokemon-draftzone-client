import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import {
  DataService,
  PokemonFullData,
} from '@pdz/core/services/data.service';
import { SCORE_MAX } from '@pdz/shared/data';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import {
  FitNote,
  FitPokemon,
  FitPreset,
  FitSide,
  rankByFit,
} from '@pdz/features/tools/pokemon-search/recommend/rank-by-fit';
import {
  noteGlyph,
  noteSentence,
  noteWord,
} from '@pdz/features/tools/pokemon-search/recommend/fit-notes';

type BadgeStyle = 'plain' | 'discs' | 'hoist' | 'overlay' | 'plainSprite';
type Width = 'panel' | 'medium' | 'full';

type Badge = {
  key: string;
  icon: string;
  svg: boolean;
  types?: string[];
  wall?: FitSide;
  word: string;
  sentence: string;
};

type Row = {
  rank: number;
  pokemon: PokemonFullData;
  cost: number | null;
  share: number;
  badges: Badge[];
};

const RULESET = 'Gen9 NatDex';
const SHOWN = 18;
const MAX_BADGES = 3;
const HOIST_SHARE = 0.5;

const TEAMS: { id: string; label: string; members: string[] }[] = [
  { id: 'empty', label: 'Empty', members: [] },
  {
    id: 'special',
    label: 'Special Heavy',
    members: ['fluttermane', 'gholdengo', 'hydreigon', 'volcarona'],
  },
  {
    id: 'slow',
    label: 'Slow and Bulky',
    members: ['toxapex', 'ferrothorn', 'hippowdon', 'blissey'],
  },
  {
    id: 'weak',
    label: 'Shared Weakness',
    members: ['heatran', 'magnezone', 'rotomwash', 'tinglu'],
  },
];

const BADGE_STYLES: { value: BadgeStyle; label: string; blurb: string }[] = [
  {
    value: 'plain',
    label: 'Plain',
    blurb:
      'Round 1 minus the +. Bare icons; the shield covers defense, hover it for the types.',
  },
  {
    value: 'discs',
    label: 'Discs',
    blurb:
      'Every reason sits in the same small tinted circle, so they read as one set. Covering weaknesses and taking hits share one shield; hover it for the types.',
  },
  {
    value: 'hoist',
    label: 'Shared Strip',
    blurb:
      'Reasons that most picks share move to one strip above the grid, with words since they appear once. Cards keep only what sets them apart; many end up with none.',
  },
  {
    value: 'overlay',
    label: 'On Sprite',
    blurb:
      'Shared strip, and the remaining discs stack down the left edge of the sprite, so the card is just sprite, name and bar.',
  },
  {
    value: 'plainSprite',
    label: 'Plain On Sprite',
    blurb:
      'Bare icons, no circles, stacked down the left edge of the sprite. Every reason stays on its card; no shared strip.',
  },
];

function sampleCost(pokemon: PokemonFullData): number {
  let hash = 0;
  for (const char of pokemon.id) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  const base = Math.round((pokemon.scores.overall / SCORE_MAX) * 16) + 2;
  return Math.max(1, Math.min(20, base + (hash % 7) - 3));
}

function draftable(list: readonly PokemonFullData[]): PokemonFullData[] {
  return list.filter(
    (pokemon) =>
      !pokemon.nfe &&
      !pokemon.isMega &&
      !pokemon.isPrimal &&
      !pokemon.isGigantamax,
  );
}

function defenseBadge(notes: readonly FitNote[]): Badge | null {
  const types = notes.flatMap((n) => (n.kind === 'covers' ? n.types : []));
  const wall = notes.find((n) => n.kind === 'wall');
  if (!types.length && !wall) return null;
  return {
    key: `defense:${types.join(',')}:${wall?.side ?? ''}`,
    icon: 'shield',
    svg: false,
    types,
    wall: wall?.side,
    word: 'Defense',
    sentence: 'Helps your defense',
  };
}

function badgesFor(notes: readonly FitNote[]): Badge[] {
  const badges: Badge[] = [];
  let defensePlaced = false;
  for (const note of notes) {
    if (note.kind === 'covers' || note.kind === 'wall') {
      if (defensePlaced) continue;
      defensePlaced = true;
      const badge = defenseBadge(notes);
      if (badge) badges.push(badge);
      continue;
    }
    badges.push(badgeOf(note));
  }
  return badges;
}

function badgeOf(note: FitNote): Badge {
  const sentence = noteSentence(note);
  const glyph = noteGlyph(note);
  const detail =
    note.kind === 'raises'
      ? note.axis
      : note.kind === 'attacker' || note.kind === 'wall'
        ? note.side
        : note.kind === 'adds'
          ? note.archetype
          : '';
  return {
    key: `${note.kind}:${detail}`,
    icon: glyph.icon,
    svg: !!glyph.svg,
    word: noteWord(note).replace(/^\+/, ''),
    sentence,
  };
}

@Component({
  selector: 'pdz-debug-fit-lab',
  templateUrl: './fit-lab.component.html',
  styleUrl: './fit-lab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    PageComponent,
    PageHeaderComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    CardComponent,
    PokemonTypeComponent,
    SpriteComponent,
    IconComponent,
    TooltipDirective,
    EmptyStateComponent,
    SkeletonLayoutComponent,
  ],
})
export class DebugFitLabComponent {
  private readonly data = inject(DataService);

  protected readonly teams = TEAMS;
  protected readonly badgeStyles = BADGE_STYLES;

  protected readonly teamId = signal('slow');
  protected readonly preset = signal<FitPreset>('balanced');
  protected readonly badge = signal<BadgeStyle>('plainSprite');
  protected readonly width = signal<Width>('full');
  protected readonly costs = signal<'on' | 'off'>('on');

  private readonly pokemon = toSignal(
    this.data.getPokemonList(RULESET).pipe(
      map((list) => ({ list, failed: false })),
      catchError(() => of({ list: [] as PokemonFullData[], failed: true })),
    ),
  );

  protected readonly loading = computed(() => !this.pokemon());
  protected readonly failed = computed(() => !!this.pokemon()?.failed);

  private readonly byId = computed(
    () => new Map((this.pokemon()?.list ?? []).map((p) => [p.id, p])),
  );

  protected readonly team = computed(() => {
    const members = TEAMS.find((t) => t.id === this.teamId())?.members ?? [];
    const byId = this.byId();
    return members
      .map((id) => byId.get(id))
      .filter((p): p is PokemonFullData => !!p);
  });

  private readonly ranked = computed<Row[]>(() => {
    const list = draftable(this.pokemon()?.list ?? []);
    if (!list.length) return [];
    const withCosts = this.costs() === 'on';
    const toFit = (pokemon: PokemonFullData): FitPokemon => ({
      id: pokemon.id,
      name: pokemon.name,
      scores: pokemon.scores,
      stats: pokemon.scoreStats ?? pokemon.baseStats,
      weaks: pokemon.weaks,
      resists: pokemon.resists,
      immunities: pokemon.immunities,
      cost: withCosts ? sampleCost(pokemon) : null,
    });
    const pool = list.map(toFit);
    const results = rankByFit(pool, this.team().map(toFit), this.preset(), {
      pool,
    }).slice(0, SHOWN);
    const top = results[0]?.fit || 1;
    const byId = this.byId();
    return results.map((result, index) => ({
      rank: index + 1,
      pokemon: byId.get(result.pokemon.id)!,
      cost: result.pokemon.cost ?? null,
      share: Math.max(0, result.fit / top),
      badges: badgesFor(result.notes),
    }));
  });

  protected readonly hoisting = computed(
    () => this.badge() === 'hoist' || this.badge() === 'overlay',
  );

  protected readonly onSprite = computed(
    () => this.badge() === 'overlay' || this.badge() === 'plainSprite',
  );

  protected readonly shared = computed<Badge[]>(() => {
    if (!this.hoisting()) return [];
    const rows = this.ranked();
    const counts = new Map<string, { badge: Badge; count: number }>();
    for (const row of rows) {
      for (const badge of row.badges) {
        const entry = counts.get(badge.key) ?? { badge, count: 0 };
        entry.count += 1;
        counts.set(badge.key, entry);
      }
    }
    return [...counts.values()]
      .filter((entry) => entry.count >= rows.length * HOIST_SHARE)
      .sort((a, b) => b.count - a.count)
      .map((entry) => entry.badge);
  });

  protected readonly rows = computed<Row[]>(() => {
    const shared = new Set(this.shared().map((badge) => badge.key));
    return this.ranked().map((row) => ({
      ...row,
      badges: row.badges
        .filter((badge) => !shared.has(badge.key))
        .slice(0, MAX_BADGES),
    }));
  });

  protected readonly blurb = computed(
    () => BADGE_STYLES.find((s) => s.value === this.badge())?.blurb ?? '',
  );

  protected set<T>(target: { set(value: T): void }, value: unknown): void {
    if (value != null) target.set(value as T);
  }
}
