import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import {
  DEMO_TOUR_PARAM,
  DemoTourPlace,
  isAtTourStep,
  tourPlaceFromUrl,
  tourStepLink,
} from './demo-tours';

@Injectable({ providedIn: 'root' })
export class DemoTourService {
  private readonly router = inject(Router);
  private readonly url = signal(this.router.url);
  private readonly reached = signal<DemoTourPlace | null>(null);

  readonly running = computed(() => {
    const place = tourPlaceFromUrl(this.url());
    return place && isAtTourStep(this.url(), place) ? place : null;
  });
  readonly paused = computed(() => (this.running() ? null : this.reached()));

  constructor() {
    this.read();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.read());
  }

  go(place: DemoTourPlace): void {
    const { path, queryParams } = tourStepLink(place);
    void this.router.navigate(path, { queryParams });
  }

  end(): void {
    this.reached.set(null);
    void this.router.navigate([], {
      queryParams: { [DEMO_TOUR_PARAM]: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  forget(): void {
    this.reached.set(null);
  }

  private read(): void {
    this.url.set(this.router.url);
    const place = this.running() ?? tourPlaceFromUrl(this.router.url);
    if (place) this.reached.set(place);
  }
}
