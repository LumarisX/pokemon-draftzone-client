import { Routes } from '@angular/router';
import { DebugComponent } from './debug.component';
import { DebugComponentsComponent } from './components/debug-components.component';
import { DebugSpritesComponent } from './sprites/debug-sprites.component';
import { KoLabComponent } from './ko-lab/ko-lab.component';
import { SettingsLabComponent } from './settings-lab/settings-lab.component';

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
    path: 'ko-lab',
    component: KoLabComponent,
  },
  {
    path: 'settings-lab',
    component: SettingsLabComponent,
  },
];
