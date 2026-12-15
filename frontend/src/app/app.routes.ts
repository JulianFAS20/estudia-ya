import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home').then((m) => m.HomePage), title: 'Estudia Ya' },
  {
    path: 'materials/new',
    loadComponent: () => import('./pages/new-material/new-material').then((m) => m.NewMaterialPage),
    title: 'Nuevo material · Estudia Ya',
  },
  {
    path: 'materials/:id',
    loadComponent: () => import('./pages/material/material').then((m) => m.MaterialPage),
    title: 'Material · Estudia Ya',
  },
  {
    path: 'sessions/:id',
    loadComponent: () => import('./pages/session/session').then((m) => m.SessionPage),
    title: 'Estudiando · Estudia Ya',
  },
  {
    path: 'sessions/:id/result',
    loadComponent: () => import('./pages/result/result').then((m) => m.ResultPage),
    title: 'Resultado · Estudia Ya',
  },
  { path: '**', redirectTo: '' },
];
