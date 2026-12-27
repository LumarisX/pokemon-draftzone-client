import { Routes } from '@angular/router';
import { QuickDraftComponent } from './quick-draft.component';
import { QuickDraftRoomComponent } from './room/quick-draft-room.component';

export const routes: Routes = [
  {
    path: '',
    component: QuickDraftComponent,
  },
  {
    path: ':code',
    component: QuickDraftRoomComponent,
  },
];
