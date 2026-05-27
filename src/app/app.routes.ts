import { Routes } from '@angular/router';
import { WorkspaceComponent } from './pages/workspace/workspace.component';

export const routes: Routes = [
  { path: '', component: WorkspaceComponent },
  { path: '**', redirectTo: '' }
];
