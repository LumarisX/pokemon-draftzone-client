import { inject, Injectable } from '@angular/core';
import { SpriteService } from '@pdz/core/services/sprite.service';
import {
  canvasBlob,
  fitText,
  loadFirstImage,
  loadFonts,
  loadLogo,
  themeColor,
  themeFont,
} from '@pdz/core/utils/canvas-image';
import { Pokemon } from '@pdz/core/utils/pokemon';
import { GradeLetter, gradeColor, gradeFrom } from '@pdz/shared/data/grade/grade';
import { DEFAULT_TEAM_LOGO } from '@pdz/shared/images/team-logo/team-logo.component';
import { BoardRow } from './power-rankings.model';

export type ImageTeam = {
  name: string;
  logo: string | null;
  coach: string | null;
  pool: string | null;
  roster: Pokemon[];
};

export type RankingImage = {
  eyebrow: string | null;
  title: string;
  detail: string;
  rows: { letter: GradeLetter; teams: ImageTeam[] }[];
};

type Assets = {
  logos: Map<string, HTMLImageElement | null>;
  sprites: Map<string, HTMLImageElement>;
  brand: HTMLImageElement | null;
};

type Colors = Record<
  'ground' | 'raised' | 'border' | 'inset' | 'ink' | 'muted',
  string
>;

type Fonts = { display: string; body: string };

const IMAGE = {
  scale: 2,
  padding: 40,
  headerHeight: 112,
  footerHeight: 64,
  labelWidth: 88,
  labelGap: 16,
  rowGap: 12,
  emptyRow: 72,
  columns: 3,
  tileWidth: 500,
  tileGap: 12,
  tilePad: 14,
  logo: 44,
  sprite: 36,
  spriteGap: 2,
  radius: 12,
};

const IMAGE_WIDTH =
  IMAGE.padding * 2 +
  IMAGE.labelWidth +
  IMAGE.labelGap +
  IMAGE.tileWidth * IMAGE.columns +
  IMAGE.tileGap * (IMAGE.columns - 1);

const SPRITES_PER_LINE = Math.floor(
  (IMAGE.tileWidth - IMAGE.tilePad * 2 + IMAGE.spriteGap) /
    (IMAGE.sprite + IMAGE.spriteGap),
);

export function buildRankingImage(
  rows: readonly BoardRow[],
  poolName: (pool: string) => string | null,
  heading: { eyebrow: string | null; detail: string },
): RankingImage {
  return {
    eyebrow: heading.eyebrow,
    title: 'Power Rankings',
    detail: heading.detail,
    rows: rows.map((row) => ({
      letter: row.letter,
      teams: row.teams.map((team) => ({
        name: team.name,
        logo: team.logo,
        coach: team.coach,
        pool: poolName(team.pool),
        roster: team.roster,
      })),
    })),
  };
}

export function tileHeight(team: Pick<ImageTeam, 'roster'>): number {
  const lines = Math.ceil(team.roster.length / SPRITES_PER_LINE);
  const sprites = lines
    ? IMAGE.tilePad / 2 + lines * (IMAGE.sprite + IMAGE.spriteGap)
    : 0;
  return IMAGE.tilePad * 2 + IMAGE.logo + sprites;
}

export function rowLayout(teams: readonly Pick<ImageTeam, 'roster'>[]) {
  const lines: number[] = [];
  for (let start = 0; start < teams.length; start += IMAGE.columns)
    lines.push(
      Math.max(...teams.slice(start, start + IMAGE.columns).map(tileHeight)),
    );
  const content = lines.reduce(
    (sum, line, index) => sum + line + (index ? IMAGE.tileGap : 0),
    0,
  );
  return { lines, height: Math.max(IMAGE.emptyRow, content) };
}

export function imageHeight(image: RankingImage): number {
  return (
    IMAGE.padding * 2 +
    IMAGE.headerHeight +
    IMAGE.footerHeight +
    image.rows.reduce(
      (sum, row, index) =>
        sum + rowLayout(row.teams).height + (index ? IMAGE.rowGap : 0),
      0,
    )
  );
}

function gradeFill(grade: number, fallback: string): string {
  const token = gradeColor(grade)?.match(/--pdz-color-([\w-]+)/)?.[1];
  return token ? themeColor(token, fallback) : fallback;
}

function spriteKey(pokemon: Pokemon): string {
  return `${pokemon.id}:${(pokemon as { shiny?: boolean }).shiny ? 1 : 0}`;
}

@Injectable({ providedIn: 'root' })
export class PowerRankingsImageService {
  private readonly sprites = inject(SpriteService);

  async render(image: RankingImage): Promise<Blob> {
    const display = themeFont('display');
    const body = themeFont('body');
    const [assets] = await Promise.all([
      this.loadAssets(image),
      loadFonts([`700 34px ${display}`, `600 18px ${body}`, `400 15px ${body}`]),
    ]);
    const blob = await this.draw(image, assets, { display, body });
    if (!blob) throw new Error('Could not draw the power rankings.');
    return blob;
  }

  private async loadAssets(image: RankingImage): Promise<Assets> {
    const teams = image.rows.flatMap((row) => row.teams);
    const logoSources = new Set(
      teams.flatMap((team) => (team.logo ? [team.logo] : [])),
    );
    const pokemon = new Map(
      teams.flatMap((team) => team.roster).map((mon) => [spriteKey(mon), mon]),
    );

    const brand = await loadFirstImage([DEFAULT_TEAM_LOGO]);
    const logos = new Map<string, HTMLImageElement | null>();
    const sprites = new Map<string, HTMLImageElement>();
    await Promise.all([
      ...[...logoSources].map(async (src) => {
        logos.set(src, await loadLogo(src));
      }),
      ...[...pokemon].map(async ([key, mon]) => {
        const loaded = await loadFirstImage(this.sprites.canvasPaths(mon));
        if (loaded) sprites.set(key, loaded);
      }),
    ]);
    return { logos, sprites, brand };
  }

  private draw(
    image: RankingImage,
    assets: Assets,
    fonts: Fonts,
  ): Promise<Blob | null> {
    const height = imageHeight(image);
    const canvas = document.createElement('canvas');
    canvas.width = IMAGE_WIDTH * IMAGE.scale;
    canvas.height = height * IMAGE.scale;
    const context = canvas.getContext('2d');
    if (!context) return Promise.resolve(null);
    context.scale(IMAGE.scale, IMAGE.scale);
    context.imageSmoothingQuality = 'high';

    const colors: Colors = {
      ground: themeColor('ground', '#14151a'),
      raised: themeColor('raised', '#1d1f26'),
      border: themeColor('border-subtle', '#30323b'),
      inset: themeColor('inset', '#101116'),
      ink: themeColor('on-surface', '#f2f2f5'),
      muted: themeColor('on-surface-muted', '#a5a7b0'),
    };

    context.fillStyle = colors.ground;
    context.fillRect(0, 0, IMAGE_WIDTH, height);
    context.textBaseline = 'alphabetic';

    const left = IMAGE.padding;
    const right = IMAGE_WIDTH - IMAGE.padding;
    let y = IMAGE.padding;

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
    context.fillText(image.title, left, y + 58);
    context.fillStyle = colors.muted;
    context.font = `400 16px ${fonts.body}`;
    context.fillText(fitText(context, image.detail, right - left), left, y + 86);
    y += IMAGE.headerHeight;

    image.rows.forEach((row, index) => {
      if (index) y += IMAGE.rowGap;
      const layout = rowLayout(row.teams);
      const letterGrade = gradeFrom(row.letter);

      context.fillStyle = gradeFill(letterGrade, colors.inset);
      context.beginPath();
      context.roundRect(left, y, IMAGE.labelWidth, layout.height, IMAGE.radius);
      context.fill();
      context.fillStyle = colors.ink;
      context.font = `700 36px ${fonts.display}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(row.letter, left + IMAGE.labelWidth / 2, y + layout.height / 2);
      context.textAlign = 'left';
      context.textBaseline = 'alphabetic';

      const tilesLeft = left + IMAGE.labelWidth + IMAGE.labelGap;
      if (!row.teams.length) {
        context.strokeStyle = colors.border;
        context.setLineDash([6, 6]);
        context.beginPath();
        context.roundRect(tilesLeft + 0.5, y + 0.5, right - tilesLeft - 1, layout.height - 1, IMAGE.radius);
        context.stroke();
        context.setLineDash([]);
      }

      let lineTop = y;
      layout.lines.forEach((lineHeight, line) => {
        if (line) lineTop += IMAGE.tileGap;
        row.teams
          .slice(line * IMAGE.columns, line * IMAGE.columns + IMAGE.columns)
          .forEach((team, column) => {
            const x = tilesLeft + column * (IMAGE.tileWidth + IMAGE.tileGap);
            this.drawTile(context, team, x, lineTop, lineHeight, assets, colors, fonts);
          });
        lineTop += lineHeight;
      });

      y += layout.height;
    });

    const footerMid = height - IMAGE.padding - IMAGE.footerHeight / 2 + 12;
    context.fillStyle = colors.muted;
    context.font = `600 16px ${fonts.body}`;
    context.textAlign = 'right';
    context.textBaseline = 'middle';
    const brandText = 'Pokémon DraftZone';
    context.fillText(brandText, right, footerMid);
    if (assets.brand) {
      const size = 28;
      const textWidth = context.measureText(brandText).width;
      context.drawImage(assets.brand, right - textWidth - 10 - size, footerMid - size / 2, size, size);
    }
    context.textAlign = 'left';

    return canvasBlob(canvas);
  }

  private drawTile(
    context: CanvasRenderingContext2D,
    team: ImageTeam,
    x: number,
    y: number,
    height: number,
    assets: Assets,
    colors: Colors,
    fonts: Fonts,
  ): void {
    context.fillStyle = colors.raised;
    context.strokeStyle = colors.border;
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x + 0.5, y + 0.5, IMAGE.tileWidth - 1, height - 1, IMAGE.radius);
    context.fill();
    context.stroke();

    const inner = x + IMAGE.tilePad;
    const innerWidth = IMAGE.tileWidth - IMAGE.tilePad * 2;
    const top = y + IMAGE.tilePad;

    const logo = (team.logo ? assets.logos.get(team.logo) : null) ?? assets.brand;
    if (logo) this.drawContained(context, logo, inner, top, IMAGE.logo);

    const textLeft = inner + IMAGE.logo + 12;
    const textWidth = innerWidth - IMAGE.logo - 12;
    const meta = [team.coach, team.pool].filter(Boolean).join(' · ');
    context.textBaseline = 'middle';
    context.fillStyle = colors.ink;
    context.font = `600 18px ${fonts.body}`;
    context.fillText(
      fitText(context, team.name, textWidth),
      textLeft,
      top + (meta ? IMAGE.logo / 2 - 10 : IMAGE.logo / 2),
    );
    if (meta) {
      context.fillStyle = colors.muted;
      context.font = `400 15px ${fonts.body}`;
      context.fillText(fitText(context, meta, textWidth), textLeft, top + IMAGE.logo / 2 + 12);
    }
    context.textBaseline = 'alphabetic';

    const spritesTop = top + IMAGE.logo + IMAGE.tilePad / 2;
    team.roster.forEach((pokemon, index) => {
      const sprite = assets.sprites.get(spriteKey(pokemon));
      if (!sprite) return;
      const column = index % SPRITES_PER_LINE;
      const line = Math.floor(index / SPRITES_PER_LINE);
      this.drawContained(
        context,
        sprite,
        inner + column * (IMAGE.sprite + IMAGE.spriteGap),
        spritesTop + line * (IMAGE.sprite + IMAGE.spriteGap),
        IMAGE.sprite,
      );
    });
  }

  private drawContained(
    context: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    size: number,
  ): void {
    const scale = Math.min(size / image.width, size / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    context.drawImage(image, x + (size - width) / 2, y + (size - height) / 2, width, height);
  }
}

