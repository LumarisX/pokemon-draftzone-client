import { DefaultUrlSerializer, UrlTree } from '@angular/router';
import { LEAGUE_ZONE_PATH, TOURNAMENTS_PATH } from '@pdz/core/route-paths';
import { DEMO_PATH, DEMO_STAGES, DEMO_VIEWS } from './demo-league';

const STAGE = DEMO_STAGES.map(({ key }) => key).join('|');
const END = '(?=[/?#]|$)';
const DEMO_ROOT = new RegExp(`^/${DEMO_PATH}(?=[?#]|$)`);

const ADDRESSES = DEMO_VIEWS.map(({ path, slug }) => {
  const shown = `/${DEMO_PATH}/${path}`;
  const routed = `/${LEAGUE_ZONE_PATH}/${slug}`;
  return {
    shown,
    routed,
    shownStage: new RegExp(`^${shown}/(${STAGE})${END}`),
    shownLeague: new RegExp(`^${shown}${END}`),
    routedStage: new RegExp(`^${routed}/${TOURNAMENTS_PATH}/(${STAGE})${END}`),
    routedLeague: new RegExp(`^${routed}${END}`),
  };
});

export function toRoutedUrl(url: string): string {
  const rooted = (url.startsWith('/') ? url : `/${url}`).replace(
    DEMO_ROOT,
    ADDRESSES[0].shown,
  );
  for (const { routed, shownStage, shownLeague } of ADDRESSES) {
    if (shownStage.test(rooted))
      return rooted.replace(shownStage, `${routed}/${TOURNAMENTS_PATH}/$1`);
    if (shownLeague.test(rooted)) return rooted.replace(shownLeague, routed);
  }
  return url;
}

export function toShownUrl(url: string): string {
  for (const { shown, routedStage, routedLeague } of ADDRESSES) {
    if (routedStage.test(url)) return url.replace(routedStage, `${shown}/$1`);
    if (routedLeague.test(url)) return url.replace(routedLeague, shown);
  }
  return url;
}

export class DemoUrlSerializer extends DefaultUrlSerializer {
  override parse(url: string): UrlTree {
    return super.parse(toRoutedUrl(url));
  }

  override serialize(tree: UrlTree): string {
    return toShownUrl(super.serialize(tree));
  }
}
