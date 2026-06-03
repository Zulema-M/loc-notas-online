import { Routes } from '@angular/router';
import { NotepadComponent } from './pages/notepad/notepad';

export const routes: Routes = [
  { path: '', component: NotepadComponent }, // Ruta inicial
  { path: '**', redirectTo: '' } // Redirección por si escriben cualquier otra cosa
];
