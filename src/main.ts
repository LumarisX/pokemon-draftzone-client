import { bootstrapApplication } from '@angular/platform-browser';
import { reportStartCrash } from '@pdz/core/telemetry/telemetry-sender';
import { PDZComponent } from '@pdz/pdz.component';
import { pdzConfig } from './pdz.config';

bootstrapApplication(PDZComponent, pdzConfig).catch((err) => {
  console.error(err);
  reportStartCrash(err);
});
