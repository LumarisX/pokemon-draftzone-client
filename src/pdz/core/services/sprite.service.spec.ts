import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SettingsService } from '@pdz/layout/top-navbar/settings.service';
import { SpriteService } from './sprite.service';

function setup(spriteSet: string) {
  TestBed.configureTestingModule({
    providers: [
      { provide: SettingsService, useValue: { settings: signal({ spriteSet }) } },
    ],
  });
  return TestBed.inject(SpriteService);
}

describe('SpriteService.canvasPaths', () => {
  it('skips hosts a canvas cannot read and falls back to PokeAPI HOME renders', () => {
    const paths = setup('home').canvasPaths({ id: 'garchomp' });

    expect(paths[0]).toBe(
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/445.png',
    );
    expect(paths.some((path) => path.includes('pokemonshowdown'))).toBe(false);
  });

  it("keeps the viewer's own set when it is canvas-safe", () => {
    const paths = setup('pmd').canvasPaths({ id: 'garchomp' });

    expect(paths[0]).toContain('PMDCollab');
    expect(paths).toContain(
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/445.png',
    );
  });

  it('uses the shiny render for a shiny Pokémon', () => {
    expect(setup('home').canvasPaths({ id: 'garchomp', shiny: true })[0]).toBe(
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/445.png',
    );
  });

  it('returns nothing for an unknown Pokémon', () => {
    expect(setup('home').canvasPaths({ id: 'notapokemon' })).toEqual([]);
  });
});

describe('SpriteService.canvasSprites', () => {
  it('carries the facing pdz-sprite uses so every render faces one way', () => {
    const service = setup('home');

    expect(service.canvasSprites({ id: 'garchomp' })[0]).toEqual(
      expect.objectContaining({ flip: false, outline: true }),
    );
    expect(service.canvasSprites({ id: 'ivysaur' })[0].flip).toBe(true);
  });

  it('flips every headshot like the PMD set does', () => {
    const [headshot] = setup('pmd').canvasSprites({ id: 'garchomp' });

    expect(headshot).toEqual(
      expect.objectContaining({ flip: true, outline: false }),
    );
  });
});
