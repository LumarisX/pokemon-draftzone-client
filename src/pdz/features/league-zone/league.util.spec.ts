import { discordInviteUrl } from './league.util';

describe('discordInviteUrl', () => {
  it.each([
    'abc-123',
    ' abc-123 ',
    'discord.gg/abc-123',
    'https://discord.gg/abc-123',
    'https://discord.gg/abc-123/',
    'https://discord.com/invite/abc-123?event=1',
    'http://www.discordapp.com/invite/abc-123',
  ])('links %s to the invite', (saved) => {
    expect(discordInviteUrl(saved)).toBe('https://discord.gg/abc-123');
  });

  it.each([
    '',
    null,
    undefined,
    'discord.gg',
    'https://example.com/abc',
    'https://discord.com/channels/1/2',
    'javascript:void(0)',
  ])('gives no link for %s', (saved) => {
    expect(discordInviteUrl(saved)).toBeNull();
  });
});
