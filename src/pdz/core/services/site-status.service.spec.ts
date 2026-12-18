import { TestBed } from '@angular/core/testing';
import { safeStorage } from '@pdz/core/utils/storage';
import { parseNotice, SiteStatusService } from './site-status.service';

function respond(body: unknown, type = 'application/json') {
  return jest.fn().mockResolvedValue({
    ok: true,
    headers: { get: () => type },
    json: async () => body,
  });
}

function windowAt(startMs: number, endMs: number, message?: string) {
  return {
    maintenance: {
      id: 'm-1',
      start: new Date(Date.now() + startMs).toISOString(),
      end: new Date(Date.now() + endMs).toISOString(),
      ...(message ? { message } : {}),
    },
  };
}

describe('parseNotice', () => {
  it('reads a window', () => {
    const notice = parseNotice(windowAt(60_000, 120_000, ' Moving servers. '));
    expect(notice?.id).toBe('m-1');
    expect(notice?.message).toBe('Moving servers.');
  });

  it('treats a cleared or malformed file as no notice', () => {
    expect(parseNotice({ maintenance: null })).toBeNull();
    expect(parseNotice({ maintenance: { id: 'x', start: 'soon', end: 'later' } })).toBeNull();
    expect(parseNotice(windowAt(120_000, 60_000))).toBeNull();
    expect(parseNotice('<html>')).toBeNull();
  });
});

describe('SiteStatusService', () => {
  let service: SiteStatusService;
  const realFetch = global.fetch;

  beforeEach(() => {
    safeStorage.remove('pdz.siteNotice.dismissed');
    service = TestBed.inject(SiteStatusService);
  });

  afterEach(() => {
    global.fetch = realFetch;
  });

  it('shows an upcoming window until it is dismissed', async () => {
    global.fetch = respond(windowAt(60 * 60_000, 2 * 60 * 60_000));
    await service.refresh();

    expect(service.phase()).toBe('upcoming');
    expect(service.visible()).toBe(true);

    service.dismiss();
    expect(service.visible()).toBe(false);
    expect(safeStorage.get('pdz.siteNotice.dismissed')).toBe('m-1');
  });

  it('cannot dismiss a window in progress', async () => {
    global.fetch = respond(windowAt(-60_000, 60 * 60_000));
    await service.refresh();

    service.dismiss();

    expect(service.active()).toBe(true);
    expect(service.visible()).toBe(true);
  });

  it('hides a window that has ended', async () => {
    global.fetch = respond(windowAt(-2 * 60_000, -60_000));
    await service.refresh();

    expect(service.phase()).toBeNull();
    expect(service.visible()).toBe(false);
  });

  it('treats the HTML fallback page as no notice', async () => {
    global.fetch = respond(windowAt(60_000, 120_000));
    await service.refresh();
    global.fetch = respond('<!doctype html>', 'text/html');
    await service.refresh();

    expect(service.notice()).toBeNull();
  });

  it('keeps the last notice when the file cannot be fetched', async () => {
    global.fetch = respond(windowAt(-60_000, 60 * 60_000));
    await service.refresh();
    global.fetch = jest.fn().mockRejectedValue(new TypeError('offline'));
    await service.refresh();

    expect(service.active()).toBe(true);
  });
});
