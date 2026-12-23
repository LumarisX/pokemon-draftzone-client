import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { parseDemoUrl } from './core/demo/demo-league';
import { DemoBarComponent } from './layout/demo-bar/demo-bar.component';
import { DemoTourComponent } from './layout/demo-tour/demo-tour.component';
import { ErrorComponent } from './layout/error/error.component';
import { SiteNoticeComponent } from './layout/site-notice/site-notice.component';
import { TopNavbarComponent } from './layout/top-navbar/top-navbar.component';
import { SpriteFiltersComponent } from './shared/images/sprite-filters/sprite-filters.component';
import { RouteEnterDirective } from './shared/layout/route-enter.directive';

@Component({
  selector: 'pdz-root',
  templateUrl: './pdz.component.html',
  styleUrl: './pdz.component.scss',
  imports: [
    RouterOutlet,
    RouteEnterDirective,
    TopNavbarComponent,
    SiteNoticeComponent,
    DemoBarComponent,
    DemoTourComponent,
    ErrorComponent,
    SpriteFiltersComponent,
  ],
})
export class PDZComponent {
  private readonly router = inject(Router);

  protected readonly inDemo = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => !!parseDemoUrl(this.router.url)),
    ),
    { initialValue: false },
  );
}
