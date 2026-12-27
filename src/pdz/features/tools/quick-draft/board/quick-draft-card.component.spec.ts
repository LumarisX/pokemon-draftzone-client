import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { QuickDraftPokemon } from '../quick-draft.model';
import {
  DEAL_MS,
  QuickDraftCardComponent,
  SPRITE_WAIT_MS,
} from './quick-draft-card.component';

const pokemon = { id: 'pikachu', name: 'Pikachu' } as QuickDraftPokemon;

type CardInternals = {
  revealed: () => boolean;
  spriteReady: { set(ready: boolean): void };
};

describe('QuickDraftCardComponent', () => {
  function render(inputs: { pokemon: QuickDraftPokemon | null; flipped?: boolean }) {
    TestBed.overrideComponent(QuickDraftCardComponent, {
      set: { imports: [], template: '' },
    });
    const fixture = TestBed.createComponent(QuickDraftCardComponent);
    for (const [name, value] of Object.entries(inputs))
      fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    const card = fixture.componentInstance as unknown as CardInternals;
    const after = (ms: number) => {
      tick(ms);
      fixture.detectChanges();
      return card.revealed();
    };
    return { fixture, card, after };
  }

  it('turns over once it is dealt and its sprite has loaded', fakeAsync(() => {
    const { fixture, card, after } = render({ pokemon: null });
    expect(after(DEAL_MS)).toBe(false);
    fixture.componentRef.setInput('pokemon', pokemon);
    fixture.detectChanges();
    expect(after(100)).toBe(false);
    card.spriteReady.set(true);
    expect(after(0)).toBe(true);
    fixture.destroy();
  }));

  it('turns over anyway when the sprite is slow', fakeAsync(() => {
    const { fixture, after } = render({ pokemon });
    expect(after(SPRITE_WAIT_MS - 1)).toBe(false);
    expect(after(1)).toBe(true);
    fixture.destroy();
  }));

  it('does not wait for the sprite when showing stats', fakeAsync(() => {
    const { fixture, after } = render({ pokemon, flipped: true });
    expect(after(DEAL_MS)).toBe(true);
    fixture.destroy();
  }));
});
