import { SETTINGS_NODES } from '../settings-schema';
import {
  pageForAnchor,
  pageForKey,
  pageForNode,
  pageForPoolKey,
} from './settings-pages';

describe('settings pages', () => {
  it('opens the page that holds each linked section', () => {
    expect(pageForAnchor(null)).toBe('general');
    expect(pageForAnchor('nonsense')).toBe('general');
    expect(pageForAnchor('discord')).toBe('discord');
    expect(pageForAnchor('notifications')).toBe('discord');
    expect(pageForAnchor('pools')).toBe('draft');
    expect(pageForAnchor('standings')).toBe('season');
    expect(pageForAnchor('delete')).toBe('manage');
  });

  it('places settings that moved out of their schema section', () => {
    expect(pageForNode('general.discord')).toBe('discord');
    expect(pageForNode('draft.trades')).toBe('season');
    expect(pageForNode('pool.window')).toBe('draft');
    expect(pageForNode('draft.autoStart')).toBe('draft');
    expect(pageForNode('season.autoStart')).toBe('season');
    expect(pageForKey('discord')).toBe('discord');
    expect(pageForKey('tradePointLimit')).toBe('season');
    expect(pageForPoolKey('channelId')).toBe('discord');
    expect(pageForPoolKey('draftStart')).toBe('draft');
  });

  it('never splits one setting across two pages', () => {
    for (const node of SETTINGS_NODES)
      for (const key of node.keys)
        expect(pageForKey(key)).toBe(pageForNode(node.id));
  });
});
