import { inject, Injectable } from '@angular/core';
import {
  SPRITE_OUTLINE_COLOR,
  SpriteService,
} from '@pdz/core/services/sprite.service';
import {
  canvasBlob,
  fitText,
  loadFirstImage,
  loadFirstSource,
  loadFonts,
  loadIcon,
  loadLogo,
  silhouette,
  themeColor,
  themeFont,
} from '@pdz/core/utils/canvas-image';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { svgIconPath } from '@pdz/shared/images/icon/icon.component';
import { DEFAULT_TEAM_LOGO } from '@pdz/shared/images/team-logo/team-logo.component';
import { MatchupData, SummaryPokemon } from './matchup-interface';

export type MatchupMark = 'tera' | 'z' | 'dmax';

const MARKS: readonly MatchupMark[] = ['tera', 'z', 'dmax'];

export type MatchupImagePokemon = {
  id: string;
  name: string;
  shiny?: boolean;
  speed: number | null;
  marks: MatchupMark[];
};

export type MatchupImageSide = {
  name: string;
  coach: string | null;
  logo?: string;
  roster: MatchupImagePokemon[];
};

export type MatchupImage = {
  eyebrow: string | null;
  title: string;
  detail: string;
  sides: [MatchupImageSide, MatchupImageSide];
};

type Side = 'team1' | 'team2';

type Colors = Record<
  'ground' | 'ink' | 'muted' | 'team1Fill' | 'team2Fill',
  string
>;

type Fonts = { display: string; body: string };

type LoadedSprite = {
  image: HTMLImageElement;
  flip: boolean;
  outline: HTMLCanvasElement | null;
};

type Assets = {
  sprites: Map<string, LoadedSprite>;
  logos: Map<string, HTMLImageElement>;
  marks: Map<MatchupMark, HTMLImageElement>;
  brand: HTMLImageElement | null;
};

const IMAGE = {
  scale: 2,
  width: 1200,
  padding: 40,
  headerHeight: 112,
  footerHeight: 48,
  sideGap: 16,
  panelPad: 20,
  panelHead: 60,
  tileWidth: 92,
  tileGap: 8,
  rowGap: 12,
  sprite: 64,
  nameLine: 18,
  speedLine: 16,
  radius: 12,
  logo: 52,
  logoGap: 14,
  markIcon: 22,
  outline: 0.75,
};

const OUTLINE_OFFSETS = [-1, 0, 1]
  .flatMap((dx) => [-1, 0, 1].map((dy) => [dx, dy] as const))
  .filter(([dx, dy]) => dx || dy);

const PANEL_WIDTH = (IMAGE.width - IMAGE.padding * 2 - IMAGE.sideGap) / 2;

export const TILES_PER_LINE = Math.floor(
  (PANEL_WIDTH - IMAGE.panelPad * 2 + IMAGE.tileGap) /
    (IMAGE.tileWidth + IMAGE.tileGap),
);

const TILE_HEIGHT = IMAGE.sprite + IMAGE.nameLine + IMAGE.speedLine;

function marksOf(pokemon: SummaryPokemon): MatchupMark[] {
  return MARKS.filter((mark) => !!pokemon.capt?.[mark]);
}

function logoOf(summary: MatchupData['summary'][number]): string | undefined {
  if (summary.logo === undefined) return undefined;
  return getTeamLogoSrc(summary.logo) ?? DEFAULT_TEAM_LOGO;
}

function sideOf(summary: MatchupData['summary'][number]): MatchupImageSide {
  return {
    name: `${summary.teamName}`,
    coach: summary.coach?.trim() || null,
    logo: logoOf(summary),
    roster: summary.team.map((pokemon) => ({
      id: pokemon.id,
      name: pokemon.name,
      shiny: pokemon.shiny,
      speed: pokemon.baseStats?.spe ?? null,
      marks: marksOf(pokemon),
    })),
  };
}

export function buildMatchupImage(
  data: MatchupData,
  when: string | null,
): MatchupImage {
  const [team1, team2] = data.summary;
  const { leagueName, stage, format, ruleset } = data.details;
  return {
    eyebrow: leagueName?.trim() || null,
    title: stage?.trim() || 'Matchup',
    detail: [format, ruleset, when].filter(Boolean).join(' · '),
    sides: [sideOf(team1), sideOf(team2)],
  };
}

export function panelHeight(side: Pick<MatchupImageSide, 'roster'>): number {
  const lines = Math.max(1, Math.ceil(side.roster.length / TILES_PER_LINE));
  return (
    IMAGE.panelPad * 2 +
    IMAGE.panelHead +
    lines * TILE_HEIGHT +
    (lines - 1) * IMAGE.rowGap
  );
}

export function imageHeight(image: Pick<MatchupImage, 'sides'>): number {
  return (
    IMAGE.padding * 2 +
    IMAGE.headerHeight +
    IMAGE.footerHeight +
    Math.max(...image.sides.map(panelHeight))
  );
}

function spriteKey(pokemon: Pick<MatchupImagePokemon, 'id' | 'shiny'>): string {
  return `${pokemon.id}:${pokemon.shiny ? 1 : 0}`;
}

@Injectable({ providedIn: 'root' })
export class MatchupImageService {
  private readonly sprites = inject(SpriteService);

  async render(image: MatchupImage): Promise<Blob> {
    const display = themeFont('display');
    const body = themeFont('body');
    const colors: Colors = {
      ground: themeColor('ground', '#14151a'),
      ink: themeColor('on-surface', '#f2f2f5'),
      muted: themeColor('on-surface-muted', '#a5a7b0'),
      team1Fill: themeColor('team1-subtle', '#1d2a3a'),
      team2Fill: themeColor('team2-subtle', '#3a241d'),
    };
    const [assets] = await Promise.all([
      this.loadAssets(image, colors.ink),
      loadFonts([
        `700 34px ${display}`,
        `600 22px ${body}`,
        `600 13px ${body}`,
        `400 15px ${body}`,
      ]),
    ]);
    const blob = await this.draw(image, assets, colors, { display, body });
    if (!blob) throw new Error('Could not draw the matchup.');
    return blob;
  }

  private async loadAssets(image: MatchupImage, ink: string): Promise<Assets> {
    const roster = image.sides.flatMap((side) => side.roster);
    const pokemon = new Map(roster.map((mon) => [spriteKey(mon), mon]));
    const logoSources = new Set(
      image.sides.flatMap((side) => (side.logo ? [side.logo] : [])),
    );
    const markNames = new Set(roster.flatMap((mon) => mon.marks));
    const sprites = new Map<string, LoadedSprite>();
    const logos = new Map<string, HTMLImageElement>();
    const marks = new Map<MatchupMark, HTMLImageElement>();
    const [brand] = await Promise.all([
      loadFirstImage([DEFAULT_TEAM_LOGO]),
      ...[...pokemon].map(async ([key, mon]) => {
        const loaded = await loadFirstSource(this.sprites.canvasSprites(mon));
        if (!loaded) return;
        sprites.set(key, {
          image: loaded.image,
          flip: loaded.source.flip,
          outline: loaded.source.outline
            ? silhouette(loaded.image, SPRITE_OUTLINE_COLOR)
            : null,
        });
      }),
      ...[...logoSources].map(async (src) => {
        const loaded = await loadLogo(src);
        if (loaded) logos.set(src, loaded);
      }),
      ...[...markNames].map(async (mark) => {
        const path = svgIconPath(mark);
        const loaded = path ? await loadIcon(path, ink) : null;
        if (loaded) marks.set(mark, loaded);
      }),
    ]);
    return { sprites, logos, marks, brand };
  }

  private draw(
    image: MatchupImage,
    assets: Assets,
    colors: Colors,
    fonts: Fonts,
  ): Promise<Blob | null> {
    const height = imageHeight(image);
    const canvas = document.createElement('canvas');
    canvas.width = IMAGE.width * IMAGE.scale;
    canvas.height = height * IMAGE.scale;
    const context = canvas.getContext('2d');
    if (!context) return Promise.resolve(null);
    context.scale(IMAGE.scale, IMAGE.scale);
    context.imageSmoothingQuality = 'high';

    context.fillStyle = colors.ground;
    context.fillRect(0, 0, IMAGE.width, height);

    const left = IMAGE.padding;
    const right = IMAGE.width - IMAGE.padding;
    let y = IMAGE.padding;

    context.textBaseline = 'alphabetic';
    if (image.eyebrow) {
      context.fillStyle = colors.muted;
      context.font = `600 15px ${fonts.body}`;
      context.fillText(
        fitText(context, image.eyebrow.toUpperCase(), right - left),
        left,
        y + 16,
      );
    }
    context.fillStyle = colors.ink;
    context.font = `700 34px ${fonts.display}`;
    context.fillText(fitText(context, image.title, right - left), left, y + 58);
    context.fillStyle = colors.muted;
    context.font = `400 16px ${fonts.body}`;
    context.fillText(fitText(context, image.detail, right - left), left, y + 86);
    y += IMAGE.headerHeight;

    const panel = Math.max(...image.sides.map(panelHeight));
    image.sides.forEach((side, index) => {
      const x = left + index * (PANEL_WIDTH + IMAGE.sideGap);
      this.drawSide(
        context,
        side,
        index === 0 ? 'team1' : 'team2',
        x,
        y,
        panel,
        assets,
        colors,
        fonts,
      );
    });

    const footerMid = height - IMAGE.padding - IMAGE.footerHeight / 2 + 8;
    context.fillStyle = colors.muted;
    context.font = `600 16px ${fonts.body}`;
    context.textAlign = 'right';
    context.textBaseline = 'middle';
    const brandText = 'Pokémon DraftZone';
    context.fillText(brandText, right, footerMid);
    if (assets.brand) {
      const size = 28;
      const textWidth = context.measureText(brandText).width;
      context.drawImage(
        assets.brand,
        right - textWidth - 10 - size,
        footerMid - size / 2,
        size,
        size,
      );
    }
    context.textAlign = 'left';

    return canvasBlob(canvas);
  }

  private drawSide(
    context: CanvasRenderingContext2D,
    side: MatchupImageSide,
    team: Side,
    x: number,
    y: number,
    height: number,
    assets: Assets,
    colors: Colors,
    fonts: Fonts,
  ): void {
    const mirrored = team === 'team2';
    context.fillStyle = team === 'team1' ? colors.team1Fill : colors.team2Fill;
    context.beginPath();
    context.roundRect(x, y, PANEL_WIDTH, height, IMAGE.radius);
    context.fill();

    const inner = x + IMAGE.panelPad;
    const innerWidth = PANEL_WIDTH - IMAGE.panelPad * 2;
    const top = y + IMAGE.panelPad;
    const logoSpace = side.logo === undefined ? 0 : IMAGE.logo + IMAGE.logoGap;
    const textWidth = innerWidth - logoSpace;
    const edge = mirrored ? inner + innerWidth - logoSpace : inner + logoSpace;

    if (side.logo !== undefined) {
      const logo = assets.logos.get(side.logo) ?? assets.brand;
      if (logo)
        this.drawContained(
          context,
          logo,
          mirrored ? inner + innerWidth - IMAGE.logo : inner,
          top,
          IMAGE.logo,
          false,
        );
    }

    context.textAlign = mirrored ? 'right' : 'left';
    context.textBaseline = 'alphabetic';
    context.fillStyle = colors.ink;
    context.font = `600 22px ${fonts.body}`;
    context.fillText(fitText(context, side.name, textWidth), edge, top + 22);
    if (side.coach) {
      context.fillStyle = colors.muted;
      context.font = `400 15px ${fonts.body}`;
      context.fillText(fitText(context, side.coach, textWidth), edge, top + 46);
    }

    const tilesTop = top + IMAGE.panelHead;
    side.roster.forEach((pokemon, index) => {
      const column = index % TILES_PER_LINE;
      const line = Math.floor(index / TILES_PER_LINE);
      const offset = column * (IMAGE.tileWidth + IMAGE.tileGap);
      const tileLeft = mirrored
        ? inner + innerWidth - offset - IMAGE.tileWidth
        : inner + offset;
      this.drawTile(
        context,
        pokemon,
        !mirrored,
        tileLeft,
        tilesTop + line * (TILE_HEIGHT + IMAGE.rowGap),
        assets,
        colors,
        fonts,
      );
    });
    context.textAlign = 'left';
  }

  private drawTile(
    context: CanvasRenderingContext2D,
    pokemon: MatchupImagePokemon,
    facingRight: boolean,
    x: number,
    y: number,
    assets: Assets,
    colors: Colors,
    fonts: Fonts,
  ): void {
    const center = x + IMAGE.tileWidth / 2;
    const sprite = assets.sprites.get(spriteKey(pokemon));
    if (sprite)
      this.drawSprite(
        context,
        sprite,
        center - IMAGE.sprite / 2,
        y,
        facingRight !== sprite.flip,
      );

    pokemon.marks.forEach((mark, index) => {
      const icon = assets.marks.get(mark);
      if (!icon) return;
      this.drawContained(
        context,
        icon,
        x + IMAGE.tileWidth - IMAGE.markIcon - index * (IMAGE.markIcon + 4),
        y,
        IMAGE.markIcon,
        false,
      );
    });

    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = colors.ink;
    context.font = `600 13px ${fonts.body}`;
    context.fillText(
      fitText(context, pokemon.name, IMAGE.tileWidth),
      center,
      y + IMAGE.sprite + IMAGE.nameLine / 2,
    );
    if (pokemon.speed !== null) {
      context.fillStyle = colors.muted;
      context.font = `400 12px ${fonts.body}`;
      context.fillText(
        `${pokemon.speed} Spe`,
        center,
        y + IMAGE.sprite + IMAGE.nameLine + IMAGE.speedLine / 2,
      );
    }
  }

  private drawSprite(
    context: CanvasRenderingContext2D,
    sprite: LoadedSprite,
    x: number,
    y: number,
    flipped: boolean,
  ): void {
    const outline = sprite.outline;
    if (outline)
      OUTLINE_OFFSETS.forEach(([dx, dy]) =>
        this.drawContained(
          context,
          outline,
          x + dx * IMAGE.outline,
          y + dy * IMAGE.outline,
          IMAGE.sprite,
          flipped,
        ),
      );
    this.drawContained(context, sprite.image, x, y, IMAGE.sprite, flipped);
  }

  private drawContained(
    context: CanvasRenderingContext2D,
    image: HTMLImageElement | HTMLCanvasElement,
    x: number,
    y: number,
    size: number,
    flipped: boolean,
  ): void {
    const scale = Math.min(size / image.width, size / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    const left = x + (size - width) / 2;
    const top = y + (size - height) / 2;
    if (!flipped) {
      context.drawImage(image, left, top, width, height);
      return;
    }
    context.save();
    context.translate(left + width, top);
    context.scale(-1, 1);
    context.drawImage(image, 0, 0, width, height);
    context.restore();
  }
}
