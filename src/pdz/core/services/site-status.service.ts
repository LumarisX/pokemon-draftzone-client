import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { safeStorage } from '@pdz/core/utils/storage';

export const SITE_STATUS_PATH = '/status/site-status.json';
const POLL_MS = 5 * 60 * 1000;
const TICK_MS = 30 * 1000;
const DISMISSED_KEY = 'pdz.siteNotice.dismissed';

export interface MaintenanceNotice {
  id: string;
  start: Date;
  end: Date;
  message: string | null;
}

export type NoticePhase = 'upcoming' | 'active';

function dateOf(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseNotice(body: unknown): MaintenanceNotice | null {
  if (!body || typeof body !== 'object') return null;
  const maintenance = (body as { maintenance?: unknown }).maintenance;
  if (!maintenance || typeof maintenance !== 'object') return null;
  const { id, start, end, message } = maintenance as Record<string, unknown>;
  const startDate = dateOf(start);
  const endDate = dateOf(end);
  if (typeof id !== 'string' || !id || !startDate || !endDate) return null;
  if (endDate.getTime() <= startDate.getTime()) return null;
  return {
    id,
    start: startDate,
    end: endDate,
    message: typeof message === 'string' && message.trim() ? message.trim() : null,
  };
}

@Injectable({ providedIn: 'root' })
export class SiteStatusService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly now = signal(Date.now());
  private readonly dismissedId = signal(safeStorage.get(DISMISSED_KEY));
  private started = false;

  readonly notice = signal<MaintenanceNotice | null>(null);

  readonly phase = computed<NoticePhase | null>(() => {
    const notice = this.notice();
    const now = this.now();
    if (!notice || notice.end.getTime() <= now) return null;
    return notice.start.getTime() <= now ? 'active' : 'upcoming';
  });

  readonly active = computed(() => this.phase() === 'active');

  readonly visible = computed(() => {
    const phase = this.phase();
    if (phase === 'active') return true;
    return phase === 'upcoming' && this.dismissedId() !== this.notice()?.id;
  });

  start(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    void this.refresh();
    const poll = setInterval(() => void this.refresh(), POLL_MS);
    const tick = setInterval(() => this.now.set(Date.now()), TICK_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void this.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    this.destroyRef.onDestroy(() => {
      clearInterval(poll);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    });
  }

  dismiss(): void {
    const id = this.notice()?.id;
    if (!id || this.phase() !== 'upcoming') return;
    safeStorage.set(DISMISSED_KEY, id);
    this.dismissedId.set(id);
  }

  async refresh(): Promise<void> {
    try {
      const response = await fetch(`${SITE_STATUS_PATH}?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!response.ok) return;
      const type = response.headers.get('content-type') ?? '';
      if (!type.includes('json')) {
        this.notice.set(null);
        return;
      }
      this.notice.set(parseNotice(await response.json()));
    } catch {
      return;
    } finally {
      this.now.set(Date.now());
    }
  }
}
