import { Routes } from '@angular/router';
import { DebugComponent } from './debug.component';
import { DebugCalculatorComponent } from './calculator/debug-calculator.component';
import { DebugComponentsComponent } from './components/debug-components.component';
import { DebugFitLabComponent } from './fit-lab/fit-lab.component';
import { DebugSpritesComponent } from './sprites/debug-sprites.component';

export const routes: Routes = [
  {
    path: '',
    component: DebugComponent,
  },
  {
    path: 'components',
    component: DebugComponentsComponent,
  },
  {
    path: 'sprites',
    component: DebugSpritesComponent,
  },
  {
    path: 'fit-lab',
    component: DebugFitLabComponent,
  },
  {
    path: 'calculator',
    component: DebugCalculatorComponent,
  },
];
