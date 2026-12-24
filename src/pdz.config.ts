import {
  ApplicationConfig,
  ErrorHandler,
  provideZoneChangeDetection,
  inject,
  provideAppInitializer,
} from '@angular/core';
import { UrlSerializer, provideRouter, withRouterConfig } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAuth0, authHttpInterceptorFn } from '@auth0/auth0-angular';
import { MARKED_OPTIONS, provideMarkdown } from 'ngx-markdown';

import { routes } from '@pdz/pdz.routes';
import { DISCORD_CALLBACK_PATH, SETTINGS_PATH } from '@pdz/core/route-paths';
import { environment } from '@pdz/environments/environment';
import { demoLeagueInterceptor } from '@pdz/core/demo/demo-league.interceptor';
import { DemoUrlSerializer } from '@pdz/core/demo/demo-url-serializer';
import { authRecoveryInterceptor } from '@pdz/core/interceptors/auth-recovery.interceptor';
import { AuthRecoveryService } from '@pdz/core/services/auth-recovery.service';
import { PdzErrorHandler } from '@pdz/core/services/pdz-error-handler';
import { SwUpdateService } from '@pdz/core/services/sw-update.service';
import { TelemetryService } from '@pdz/core/telemetry/telemetry.service';

export const pdzConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    { provide: ErrorHandler, useClass: PdzErrorHandler },
    provideRouter(
      routes,
      withRouterConfig({ paramsInheritanceStrategy: 'always' }),
    ),
    { provide: UrlSerializer, useClass: DemoUrlSerializer },
    provideHttpClient(
      withInterceptors([
        demoLeagueInterceptor,
        authRecoveryInterceptor,
        authHttpInterceptorFn,
      ]),
    ),

    provideAuth0({
      domain: environment.auth.domain,
      clientId: environment.auth.clientId,
      useRefreshTokens: true,
      cacheLocation: 'localstorage',
      skipRedirectCallback:
        window.location.pathname === `/${SETTINGS_PATH}/${DISCORD_CALLBACK_PATH}`,
      authorizationParams: {
        redirect_uri: window.location.origin,
        audience: environment.auth.audience,
        scope: environment.auth.scope,
      },
      httpInterceptor: {
        allowedList: [
          {
            uri: `${environment.tls ? 'https' : 'http'}://${environment.apiUrl}/*`,
            allowAnonymous: true,
            tokenOptions: {
              authorizationParams: {
                audience: environment.auth.audience,
                scope: environment.auth.scope,
              },
            },
          },
        ],
      },
    }),

    provideMarkdown({
      markedOptions: {
        provide: MARKED_OPTIONS,
        useFactory: () => ({ breaks: true }),
      },
    }),

    provideAppInitializer(() =>
      inject(AuthRecoveryService).validateSessionOnStartup(),
    ),
    provideAppInitializer(() => inject(TelemetryService).init()),
    provideAppInitializer(() => inject(SwUpdateService).init()),
  ],
};
