import { computed, inject, Injectable } from '@angular/core';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { SettingsService } from '@pdz/layout/top-navbar/settings.service';
import {
  getPidByName,
  getPokemonData,
  isPokemonId,
  SpriteSetKey,
  SpriteSets,
} from '@pdz/shared/data/namedex';

export type SpriteData = {
  path: string;
  fallbackPaths: string[];
  classes: string[];
  flip: boolean;
};

export type CanvasSprite = { path: string; flip: boolean; outline: boolean };

export const SPRITE_OUTLINE_COLOR = '#64748b';

export type SpriteKind ='render' | 'pixel' | 'headshot';

const PIXEL_SETS: ReadonlySet<string> = new Set(['bw', 'afd', 'ani']);

const MEGA_FORME_PATH_ID = /-mega[xyz]?(-|$)/;

const CANVAS_SAFE_HOST = 'https://raw.githubusercontent.com/';

const POKEAPI_HOME =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home';

function baseFormeIds(id: string): string[] {
  const segments = id.split('-');
  const ids: string[] = [];
  for (let i = segments.length - 1; i > 0; i--) {
    ids.push(segments.slice(0, i).join('-'));
  }
  return ids;
}

@Injectable({
  providedIn: 'root',
})
export class SpriteService {
  private settingsService = inject(SettingsService);

  readonly UNKNOWN_SPRITE_PATH = '/assets/icons/unknown.svg';

  private readonly DEFAULT: SpriteSetKey = 'home';

  readonly kind = computed<SpriteKind>(() => {
    const spriteSet = this.settingsService.settings().spriteSet ?? this.DEFAULT;
    if (spriteSet === 'pmd') return 'headshot';
    if (PIXEL_SETS.has(spriteSet)) return 'pixel';
    return 'render';
  });

  public getSpriteData(
    pokemon: Pick<DraftPokemon, 'id' | 'shiny'>,
  ): SpriteData | null {
    let spriteSet = this.settingsService.settings().spriteSet;
    if (!(spriteSet && spriteSet in SpriteSets)) spriteSet = this.DEFAULT;
    const pokemonId = isPokemonId(pokemon.id)
      ? pokemon.id
      : getPidByName(pokemon.id);
    const pokemonData = pokemonId ? getPokemonData(pokemonId) : undefined;
    if (!pokemonId || !pokemonData) return null;
    let config = SpriteSets[spriteSet as SpriteSetKey];
    let props = pokemonData.sources[config.source];
    if (!props && pokemonData.default) {
      config = SpriteSets[pokemonData.default];
      props = pokemonData.sources[config.source];
    }
    if (!props) return null;
    const pathId = props.id ?? pokemonId;
    const shiny = pokemon.shiny || false;
    const path = config.getPath(pathId, shiny);

    const baseIds = baseFormeIds(pathId);
    const setBasePaths = baseIds.map((baseId) => config.getPath(baseId, shiny));
    const fallback = config.fallback?.bind(config);
    const crossSetPath = fallback ? [fallback(pathId, shiny)] : [];
    const crossSetBasePaths = fallback
      ? baseIds.map((baseId) => fallback(baseId, shiny))
      : [];

    const candidates = MEGA_FORME_PATH_ID.test(pathId)
      ? [...setBasePaths, ...crossSetPath, ...crossSetBasePaths]
      : [...crossSetPath, ...setBasePaths, ...crossSetBasePaths];
    const fallbackPaths = [...new Set(candidates)].filter(
      (candidate) => candidate && candidate !== path,
    );
    const classes = [...config.classes];
    const facing = config.facingSource
      ? pokemonData.sources[config.facingSource]
      : props;
    const flip = !!(config.flip || facing?.flip);

    return { path, fallbackPaths, classes, flip };
  }

  public canvasSprites(
    pokemon: Pick<DraftPokemon, 'id' | 'shiny'>,
  ): CanvasSprite[] {
    const pokemonId = isPokemonId(pokemon.id)
      ? pokemon.id
      : getPidByName(pokemon.id);
    const pokemonData = pokemonId ? getPokemonData(pokemonId) : undefined;
    if (!pokemonData) return [];
    const data = this.getSpriteData(pokemon);
    const own = data
      ? [data.path, ...data.fallbackPaths].map((path) => ({
          path,
          flip: data.flip,
          outline: data.classes.includes('sprite-border'),
        }))
      : [];
    const pokeapiId = pokemonData.sources.pokeapi?.id;
    const shiny = !!pokemon.shiny;
    const homeFlip = !!pokemonData.sources.ps?.flip;
    const home = pokeapiId
      ? [
          `${POKEAPI_HOME}/${shiny ? 'shiny/' : ''}${pokeapiId}.png`,
          SpriteSets.pokeapi.getPath(pokeapiId, shiny),
        ].map((path) => ({ path, flip: homeFlip, outline: true }))
      : [];
    const seen = new Set<string>();
    return [...own, ...home].filter((sprite) => {
      if (!sprite.path.startsWith(CANVAS_SAFE_HOST) || seen.has(sprite.path))
        return false;
      seen.add(sprite.path);
      return true;
    });
  }

  public canvasPaths(pokemon: Pick<DraftPokemon, 'id' | 'shiny'>): string[] {
    return this.canvasSprites(pokemon).map((sprite) => sprite.path);
  }
}
