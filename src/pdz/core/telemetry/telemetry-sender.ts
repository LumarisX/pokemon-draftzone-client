import { environment } from '@pdz/environments/environment';
import { Crash, readCrash } from './telemetry.model';

export interface TelemetryCount {
  kind: string;
  name?: string;
  count?: number;
  ms?: number;
}

export interface TelemetryBatch {
  signedIn: boolean;
  counts: TelemetryCount[];
  crashes: Crash[];
}

const LIVE_HOST = /^(www\.)?pokemondraftzone\.com$/;
const PHONE_WIDTH = 600;

export function telemetryAllowed(): boolean {
  return (
    !navigator.webdriver &&
    (environment.telemetry ?? LIVE_HOST.test(window.location.hostname))
  );
}

function siteVersion(): string {
  return (
    document
      .querySelector('meta[name="pdz-version"]')
      ?.getAttribute('content') || 'dev'
  );
}

export async function sendTelemetry(batch: TelemetryBatch): Promise<boolean> {
  const { width, height } = window.screen;
  try {
    const response = await fetch(
      `${environment.tls ? 'https' : 'http'}://${environment.apiUrl}/telemetry`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          version: siteVersion(),
          device: Math.min(width, height) < PHONE_WIDTH ? 'phone' : 'desktop',
          ...batch,
        }),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        keepalive: true,
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export function reportStartCrash(error: unknown): void {
  if (!telemetryAllowed()) return;
  const crash = readCrash(error, 'start');
  if (!crash) return;
  void sendTelemetry({
    signedIn: false,
    counts: crash === 'stale' ? [{ kind: 'stale' }] : [],
    crashes: crash === 'stale' ? [] : [crash],
  });
}
