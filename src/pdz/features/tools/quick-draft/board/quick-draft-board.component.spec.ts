import { TestBed } from '@angular/core/testing';
import { QuickDraftPokemon } from '../quick-draft.model';
import { QuickDraftBoardComponent } from './quick-draft-board.component';

type BoardInternals = {
  flipped: () => boolean;
  flip(): void;
  slots: () => { key: string; pokemon: QuickDraftPokemon | null }[];
};

const mons = (...ids: string[]) =>
  ids.map((id) => ({ id }) as QuickDraftPokemon);

describe('QuickDraftBoardComponent', () => {
  const render = () => {
    TestBed.resetTestingModule();
    TestBed.overrideComponent(QuickDraftBoardComponent, {
      set: { imports: [], template: '' },
    });
    return TestBed.createComponent(QuickDraftBoardComponent)
      .componentInstance as unknown as BoardInternals;
  };

  beforeEach(() => localStorage.clear());

  it('starts on the simple side and remembers a flip', () => {
    const board = render();
    expect(board.flipped()).toBe(false);
    board.flip();
    expect(render().flipped()).toBe(true);
  });

  it('fills waiting cards in place and deals new ones for new options', () => {
    TestBed.overrideComponent(QuickDraftBoardComponent, {
      set: { imports: [], template: '' },
    });
    const { componentRef, componentInstance } = TestBed.createComponent(
      QuickDraftBoardComponent,
    );
    const board = componentInstance as unknown as BoardInternals;
    const deal = (...ids: string[]) => {
      componentRef.setInput('options', mons(...ids));
      return board.slots().map(({ key }) => key);
    };

    const waiting = deal();
    expect(waiting).toHaveLength(3);
    expect(deal('a', 'b', 'c')).toEqual(waiting);
    expect(deal('a', 'b', 'c')).toEqual(waiting);
    const rerolled = deal('d', 'e', 'f');
    expect(rerolled).not.toEqual(waiting);
    const next = deal();
    expect(next).not.toEqual(rerolled);
    expect(deal('g', 'h', 'i')).toEqual(next);
  });
});
