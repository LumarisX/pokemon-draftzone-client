import { inject, Injectable } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import { Observable } from 'rxjs';

export type ReportDays = 7 | 30 | 90 | 365;

export interface NamedCount {
  name: string;
  count: number;
  previous: number;
}

export interface PageUse extends NamedCount {
  phone: number;
  signedIn: number;
}

export interface UsageReport {
  generatedAt: string;
  days: number;
  countingSince: string | null;
  loads: PageUse;
  daily: { date: string; count: number }[];
  versions: { version: string; date: string }[];
  pages: PageUse[];
  sources: NamedCount[];
  actions: NamedCount[];
  redirects: NamedCount[];
  notFound: NamedCount[];
}

export type ProblemSource = 'server' | 'job' | 'discord' | 'browser';

export interface Problem {
  key: string;
  source: ProblemSource;
  type: string;
  message: string;
  where: string;
  stack: string[];
  browsers: { label: string; count: number }[];
  count: number;
  firstVersion: string;
  lastVersion: string;
  firstSeen: string;
  lastSeen: string;
  fixed: boolean;
}

export interface VersionHealth {
  version: string;
  since: string;
  loads: number;
  crashes: number;
}

export interface EndpointSpeed {
  name: string;
  calls: number;
  typicalMs: number;
  slowMs: number;
}

export interface PageSpeed {
  name: string;
  loads: number;
  phoneLoadMs: number | null;
  desktopLoadMs: number | null;
  phoneTapMs: number | null;
  desktopTapMs: number | null;
}

export interface HealthReport {
  generatedAt: string;
  days: number;
  serverVersion: string;
  requests: number;
  problems: Problem[];
  versions: VersionHealth[];
  endpoints: EndpointSpeed[];
  pages: PageSpeed[];
  refusals: { code: string; message: string | null; count: number }[];
  hours: number[];
  unreachable: number;
  stale: number;
}

@Injectable({ providedIn: 'root' })
export class AdminTelemetryService {
  private readonly api = inject(ApiService);

  health(days: ReportDays): Observable<HealthReport> {
    return this.api.get<HealthReport>('admin/telemetry/health', {
      params: { days },
    });
  }

  usage(days: ReportDays): Observable<UsageReport> {
    return this.api.get<UsageReport>('admin/telemetry/usage', {
      params: { days },
    });
  }

  setFixed(key: string, fixed: boolean): Observable<{ fixed: boolean }> {
    return this.api.patch(`admin/telemetry/problems/${key}`, { fixed });
  }
}
