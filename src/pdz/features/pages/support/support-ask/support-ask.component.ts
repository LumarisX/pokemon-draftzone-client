import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SUPPORT_PATH } from '@pdz/core/route-paths';
import { SettingsService } from '@pdz/layout/top-navbar/settings.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { EMPTY, catchError } from 'rxjs';
import { ASK_LATER_DAYS, askAgainAfter, askIsDue } from './support-ask.model';

@Component({
  selector: 'pdz-support-ask',
  imports: [ButtonComponent, CardComponent, RouterLink],
  templateUrl: './support-ask.component.html',
  styleUrl: './support-ask.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[hidden]': '!shown()' },
})
export class SupportAskComponent {
  readonly completedAt = input.required<string | Date | null | undefined>();

  private readonly settings = inject(SettingsService);

  protected readonly supportLink = ['/', SUPPORT_PATH];

  protected readonly shown = computed(() =>
    askIsDue(
      this.completedAt(),
      this.settings.settings().supportAskAfter,
      Date.now(),
    ),
  );

  protected askLater(): void {
    this.settings.setSettings({
      supportAskAfter: askAgainAfter(ASK_LATER_DAYS, Date.now()),
    });
    this.settings
      .saveToServer()
      .pipe(catchError(() => EMPTY))
      .subscribe();
  }
}
