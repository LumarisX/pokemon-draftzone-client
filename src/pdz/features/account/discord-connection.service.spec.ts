import { TestBed } from '@angular/core/testing';
import { ApiService } from '@pdz/core/services/api.service';
import { RoleService } from '@pdz/core/services/role.service';
import { safeStorage } from '@pdz/core/utils/storage';
import { DiscordConnectionService } from './discord-connection.service';

const KEY = 'pdz-discord-server-link';
const INSTALL = 'https://discord.com/oauth2/authorize?client_id=1&state=srv';

describe('DiscordConnectionService server link', () => {
  let service: DiscordConnectionService;

  beforeEach(() => {
    safeStorage.remove(KEY);
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: {} },
        { provide: RoleService, useValue: {} },
      ],
    });
    service = TestBed.inject(DiscordConnectionService);
    jest.spyOn(service, 'go').mockImplementation(() => undefined);
  });

  it('remembers where to return for the state it sends to Discord', () => {
    service.goToServerLink(INSTALL, '/leagues/a/tournaments/b/manage/settings');

    expect(service.go).toHaveBeenCalledWith(INSTALL);
    expect(service.takeServerLink('srv')).toEqual({
      state: 'srv',
      returnTo: '/leagues/a/tournaments/b/manage/settings',
    });
  });

  it('hands the pending link back once', () => {
    service.goToServerLink(INSTALL, '/somewhere');
    service.takeServerLink('srv');

    expect(service.takeServerLink('srv')).toBeNull();
  });

  it('ignores a different state, leaving the pending link in place', () => {
    service.goToServerLink(INSTALL, '/somewhere');

    expect(service.takeServerLink('other')).toBeNull();
    expect(service.takeServerLink(null)).toBeNull();
    expect(service.takeServerLink('srv')).not.toBeNull();
  });

  it.each(['//evil.example', 'https://evil.example'])(
    'returns home instead of to %s',
    (returnTo) => {
      safeStorage.setJson(KEY, { state: 'srv', returnTo });

      expect(service.takeServerLink('srv')?.returnTo).toBe('/');
    },
  );
});
