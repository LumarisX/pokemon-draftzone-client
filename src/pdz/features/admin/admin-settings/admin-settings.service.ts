import { inject, Injectable } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import { Observable } from 'rxjs';

export type ChannelSetting =
  | 'errorChannelId'
  | 'summaryChannelId'
  | 'leagueAdChannelId';

export type HostingMode = 'beta' | 'open';

export type SiteSettings = Record<ChannelSetting, string> & {
  tournamentCreation: HostingMode;
  maxActiveTournaments: number;
};

export interface ChannelAccess {
  name: string | null;
  server: string | null;
  problem: string | null;
}

export interface AdminSettings {
  settings: SiteSettings;
  discordOnline: boolean;
  channels: Record<ChannelSetting, ChannelAccess | null>;
}

@Injectable({ providedIn: 'root' })
export class AdminSettingsService {
  private readonly api = inject(ApiService);

  load(): Observable<AdminSettings> {
    return this.api.get<AdminSettings>('admin/settings');
  }

  save(changes: Partial<SiteSettings>): Observable<AdminSettings> {
    return this.api.patch<AdminSettings>('admin/settings', changes);
  }

  sendTest(channel: ChannelSetting): Observable<{ sent: boolean }> {
    return this.api.post('admin/settings/test-message', { channel });
  }
}
