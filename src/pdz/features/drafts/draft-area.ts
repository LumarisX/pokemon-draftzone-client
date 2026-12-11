import { InjectionToken } from '@angular/core';
import {
  DASHBOARD_PATH,
  EXTERNAL_TOURNAMENTS_PATH,
  LEAGUE_ZONE_PATH,
} from '@pdz/core/route-paths';

export type DraftArea = {
  home: string[];
  root: string[];
};

export const EXTERNAL_DRAFTS_AREA: DraftArea = {
  home: ['/', LEAGUE_ZONE_PATH],
  root: ['/', DASHBOARD_PATH, EXTERNAL_TOURNAMENTS_PATH],
};

export const DRAFT_AREA = new InjectionToken<DraftArea>('DRAFT_AREA', {
  providedIn: 'root',
  factory: () => EXTERNAL_DRAFTS_AREA,
});

export function draftLinks(teamId: string, area: DraftArea = EXTERNAL_DRAFTS_AREA) {
  const page = [...area.root, teamId];
  return {
    home: area.home,
    page,
    form: [...page, 'form'],
    score: [...page, 'score'],
    matchup: (id: string) => [...page, 'matchup', id],
    edit: [...area.root, 'edit'],
    create: [...area.root, 'new'],
  };
}
