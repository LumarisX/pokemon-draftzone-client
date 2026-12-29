import { EMPTY_FIELD, EMPTY_SIDE, emptyState } from './calc.models';
import { fieldSummary, sideSummary } from './conditions';

const none = { fallen: false, flags: [] };

describe('condition summaries', () => {
  it('names what is on in the field', () => {
    expect(fieldSummary(EMPTY_FIELD)).toEqual(['Singles']);
    expect(
      fieldSummary({
        doubles: true,
        weather: 'raindance',
        terrain: '',
        rooms: ['trickroom'],
      }),
    ).toEqual(['Doubles', 'Rain', 'Trick Room']);
  });

  it('leaves doubles support out of a singles side', () => {
    const state = {
      ...emptyState('test'),
      sides: [
        { ...EMPTY_SIDE, spikes: 2, helpingHand: true, allyAbility: 'battery' },
        EMPTY_SIDE,
      ] as const,
    };
    const name = () => 'Battery';
    expect(sideSummary(state, 0, none, name)).toEqual(['Spikes ×2']);
    expect(
      sideSummary(
        { ...state, field: { ...EMPTY_FIELD, doubles: true } },
        0,
        none,
        name,
      ),
    ).toEqual(['Spikes ×2', 'Helping Hand', 'Ally’s Battery']);
  });
});
