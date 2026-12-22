import { Routes } from '@angular/router';
import { DebugComponent } from './debug.component';
import { DebugComponentsComponent } from './components/debug-components.component';
import { DebugSpritesComponent } from './sprites/debug-sprites.component';
import { AboutLabComponent } from './about-lab/about-lab.component';
import { KoLabComponent } from './ko-lab/ko-lab.component';
import { RulesLabComponent } from './rules-lab/rules-lab.component';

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
    path: 'rules-lab',
    component: RulesLabComponent,
  },
  {
    path: 'about-lab',
    component: AboutLabComponent,
  },
];
