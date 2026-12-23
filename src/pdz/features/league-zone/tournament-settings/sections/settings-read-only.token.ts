import { InjectionToken, Signal } from '@angular/core';

export const SETTINGS_READ_ONLY = new InjectionToken<Signal<boolean>>(
  'SETTINGS_READ_ONLY',
);
