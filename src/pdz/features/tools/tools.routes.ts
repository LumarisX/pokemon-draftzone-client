import { Routes } from '@angular/router';
import { BinderComponent } from './binder/binder.component';
import { PokemonSearchComponent } from './pokemon-search/pokemon-search.component';
import { QuickMatchupBaseComponent } from './quick-matchup/quick-matchup-base.component';
import { RandomDraftComponent } from './random-draft/random-draft.component';
import { ReplayComponent } from './replay_analyzer/replay.component';
import { TimeConverterPageComponent } from './time_converter/time_converter.component';
import { ToolsComponent } from './tools.component';
import { WheelComponent } from './wheel/wheel.component';

export const routes: Routes = [
  {
    path: '',
    component: ToolsComponent,
  },
  {
    path: 'replay-analyzer',
    component: ReplayComponent,
  },
  {
    path: 'replay-analyzer-v2',
    redirectTo: 'replay-analyzer',
  },
  {
    path: 'time-converter',
    component: TimeConverterPageComponent,
  },
  {
    path: 'pokemon-search',
    component: PokemonSearchComponent,
  },
  {
    path: 'quick-matchup',
    component: QuickMatchupBaseComponent,
  },
  {
    path: 'random-draft',
    component: RandomDraftComponent,
  },
  {
    path: 'quick-draft',
    loadChildren: () =>
      import('./quick-draft/quick-draft.routes').then((m) => m.routes),
  },
  {
    path: 'calculator',
    loadComponent: () =>
      import('./calculator/ui/calculator.component').then(
        (m) => m.CalculatorComponent,
      ),
  },
  {
    path: 'wheel',
    component: WheelComponent,
  },
  {
    path: 'binder',
    component: BinderComponent,
  },
];
