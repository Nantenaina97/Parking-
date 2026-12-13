import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';

import { adminGuard, authGuard, guestGuard, staffGuard } from './core/guards';
import { AuthService } from './core/services/auth.service';
import { ShellComponent } from './layout/shell.component';
import { ClientHomePage } from './pages/client-home.page';
import { ClientPaymentsPage } from './pages/client-payments.page';
import { ClientReservationsPage } from './pages/client-reservations.page';
import { DashboardPage } from './pages/dashboard.page';
import { ForbiddenPage, NotFoundPage } from './pages/error-pages';
import { FinancePage } from './pages/finance.page';
import { LoginPage } from './pages/login.page';
import { ParkingsPage } from './pages/parkings.page';
import { PlansPage } from './pages/plans.page';
import { ProfilePage } from './pages/profile.page';
import { RegisterPage } from './pages/register.page';
import { ReservationsPage } from './pages/reservations.page';
import { SpotsPage } from './pages/spots.page';
import { UsersPage } from './pages/users.page';

const homeRedirect: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return router.createUrlTree([auth.isAuthenticated() ? auth.homeRoute() : '/login']);
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [homeRedirect], children: [] },

  { path: 'login', component: LoginPage, canActivate: [guestGuard], title: 'Connexion — Parking Management' },
  { path: 'register', component: RegisterPage, canActivate: [guestGuard], title: 'Créer un compte — Parking Management' },

  {
    path: 'admin',
    component: ShellComponent,
    canActivate: [staffGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', component: DashboardPage, title: 'Tableau de bord — Parking Management' },
      { path: 'parkings', component: ParkingsPage, title: 'Parkings — Parking Management' },
      { path: 'spots', component: SpotsPage, title: 'Places — Parking Management' },
      { path: 'plans', component: PlansPage, title: 'Plans — Parking Management' },
      { path: 'reservations', component: ReservationsPage, title: 'Réservations — Parking Management' },
      { path: 'finance', component: FinancePage, title: 'Finance — Parking Management' },
      { path: 'users', component: UsersPage, canActivate: [adminGuard], title: 'Utilisateurs — Parking Management' },
      { path: 'profile', component: ProfilePage, title: 'Mon profil — Parking Management' }
    ]
  },

  {
    path: 'client',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', component: ClientHomePage, title: 'Réserver — Parking Management' },
      { path: 'reservations', component: ClientReservationsPage, title: 'Mes réservations — Parking Management' },
      { path: 'payments', component: ClientPaymentsPage, title: 'Mes paiements — Parking Management' },
      { path: 'profile', component: ProfilePage, title: 'Mon profil — Parking Management' }
    ]
  },

  { path: 'forbidden', component: ForbiddenPage, title: 'Accès refusé — Parking Management' },
  { path: '**', component: NotFoundPage, title: 'Page introuvable — Parking Management' }
];
