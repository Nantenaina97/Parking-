import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';

import { dateLabel, initials, statusLabel, timeAgo } from '../core/api';
import { AuthService } from '../core/services/auth.service';
import { DashboardService } from '../core/services/dashboard.service';
import { IconComponent } from '../shared/icon.component';
import { Activity } from '../core/models';

interface NavLink {
  label: string;
  path: string;
  icon: string;
  badge?: string;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  host: { '(document:click)': 'closeMenus()' },
  template: `
    @if (mobileOpen()) {
      <button class="sidebar-backdrop" type="button" (click)="mobileOpen.set(false)" aria-label="Fermer le menu"></button>
    }

    <aside class="sidebar" [class.collapsed]="collapsed()" [class.open]="mobileOpen()">
      <div class="sidebar-brand">
        <div class="brand-logo">
          <app-icon name="parking" [size]="22" [strokeWidth]="2.1" />
        </div>
        <div class="brand-text">
          <span class="brand-name">Parking</span>
          <span class="brand-tag">Management</span>
        </div>
      </div>

      <div class="sidebar-scroll">
        <div class="nav-section">Navigation</div>
        @for (link of links(); track link.path) {
          <a
            class="nav-item"
            [routerLink]="link.path"
            routerLinkActive="active"
            [title]="link.label"
            (click)="mobileOpen.set(false)"
          >
            <span class="nav-icon"><app-icon [name]="link.icon" [size]="19" /></span>
            <span class="nav-label">{{ link.label }}</span>
            @if (link.badge) {
              <span class="nav-badge">{{ link.badge }}</span>
            }
          </a>
        }

        <div class="nav-section">Compte</div>
        <a class="nav-item" [routerLink]="profileRoute()" routerLinkActive="active" title="Mon profil" (click)="mobileOpen.set(false)">
          <span class="nav-icon"><app-icon name="user" [size]="19" /></span>
          <span class="nav-label">Mon profil</span>
        </a>
      </div>

      <div class="sidebar-footer">
        <div class="sidebar-user">
          <div class="avatar accent">{{ initials(auth.user()?.fullName ?? '') }}</div>
          <div class="user-meta">
            <span class="user-name">{{ auth.user()?.fullName }}</span>
            <span class="user-role">{{ roleLabel() }}</span>
          </div>
        </div>
        <button type="button" class="nav-item mt-2" style="width: 100%; border: none; background: none; text-align: left" (click)="logout()">
          <span class="nav-icon"><app-icon name="logout" [size]="19" /></span>
          <span class="nav-label collapse-text">Déconnexion</span>
        </button>
      </div>
    </aside>

    <div class="main" [class.collapsed]="collapsed()">
      <header class="topbar">
        <button type="button" class="icon-btn" (click)="toggleSidebar()" aria-label="Réduire ou afficher le menu">
          <app-icon name="menu" [size]="19" />
        </button>

        <div class="topbar-search">
          <span class="search-icon"><app-icon name="search" [size]="17" /></span>
          <input
            class="input"
            type="search"
            [placeholder]="searchPlaceholder()"
            [value]="searchTerm()"
            (input)="searchTerm.set($any($event.target).value)"
            (keydown.enter)="runSearch()"
            aria-label="Recherche globale"
          />
        </div>

        <div class="topbar-actions">
          <button type="button" class="icon-btn" (click)="refreshPage()" aria-label="Actualiser les données" title="Actualiser">
            <app-icon name="refresh" [size]="18" />
          </button>

          <div style="position: relative" (click)="$event.stopPropagation()">
            <button type="button" class="icon-btn" (click)="toggleNotifications()" aria-label="Notifications" [attr.aria-expanded]="notifOpen()">
              <app-icon name="bell" [size]="18" />
              @if (activities().length > 0) {
                <span class="badge-dot"></span>
              }
            </button>
            @if (notifOpen()) {
              <div class="dropdown" style="width: 330px">
                <div class="dropdown-header flex-between">
                  <strong style="font-size: 13px; color: var(--primary)">Activités récentes</strong>
                  <span class="chip">{{ activities().length }}</span>
                </div>
                <div class="notif-list">
                  @for (activity of activities(); track activity.id) {
                    <div class="notif-item">
                      <span class="notif-dot" [class.accent]="activity.type === 'PAIEMENT'" [class.success]="activity.type === 'RESERVATION'"></span>
                      <div>
                        <div class="notif-title">{{ activity.title }}</div>
                        <div class="notif-desc">{{ activity.description }}</div>
                        <div class="notif-time">{{ timeAgo(activity.createdAt) }}</div>
                      </div>
                    </div>
                  } @empty {
                    <div class="empty-state" style="padding: 26px">
                      <div class="empty-title">Aucune activité</div>
                      <p class="empty-text">Les événements de la plateforme apparaîtront ici.</p>
                    </div>
                  }
                </div>
              </div>
            }
          </div>

          <div class="topbar-user" (click)="$event.stopPropagation()">
            <button type="button" class="topbar-user-trigger" (click)="toggleUserMenu()" [attr.aria-expanded]="userMenuOpen()">
              <div class="avatar">{{ initials(auth.user()?.fullName ?? '') }}</div>
              <div class="user-meta">
                <span class="name">{{ auth.user()?.fullName }}</span>
                <span class="role">{{ roleLabel() }}</span>
              </div>
              <app-icon name="chevron-down" [size]="15" />
            </button>

            @if (userMenuOpen()) {
              <div class="dropdown">
                <div class="dropdown-header">
                  <div class="flex">
                    <div class="avatar">{{ initials(auth.user()?.fullName ?? '') }}</div>
                    <div>
                      <div class="name bold" style="font-size: 13px">{{ auth.user()?.fullName }}</div>
                      <div class="tiny muted">{{ auth.user()?.email }}</div>
                    </div>
                  </div>
                  <div class="tiny muted mt-2">Membre depuis {{ dateLabel(auth.user()?.createdAt) }}</div>
                </div>
                <a class="dropdown-item" [routerLink]="profileRoute()" (click)="closeMenus()">
                  <app-icon name="user" [size]="17" /> Mon profil
                </a>
                <a class="dropdown-item" [routerLink]="homeRoute()" (click)="closeMenus()">
                  <app-icon name="dashboard" [size]="17" /> Tableau de bord
                </a>
                <div class="dropdown-divider"></div>
                <button type="button" class="dropdown-item danger" (click)="logout()">
                  <app-icon name="logout" [size]="17" /> Se déconnecter
                </button>
              </div>
            }
          </div>
        </div>
      </header>

      <main class="content">
        <router-outlet />
      </main>

      <footer class="app-footer">
        <span>© {{ year }} Parking Management — Antananarivo, Madagascar</span>
        <span class="flex" style="gap: 14px">
          <span>Version 1.0.0</span>
          <span class="flex" style="gap: 5px"><app-icon name="shield" [size]="13" /> Connexion sécurisée</span>
        </span>
      </footer>
    </div>
  `
})
export class ShellComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly dashboard = inject(DashboardService);

  readonly collapsed = signal(localStorage.getItem('pm_sidebar') === 'collapsed');
  readonly mobileOpen = signal(false);
  readonly userMenuOpen = signal(false);
  readonly notifOpen = signal(false);
  readonly searchTerm = signal('');
  readonly activities = signal<Activity[]>([]);
  readonly year = new Date().getFullYear();

  private readonly subscription = new Subscription();

  readonly roleLabel = computed(() => statusLabel(this.auth.user()?.role));
  readonly homeRoute = computed(() => this.auth.homeRoute());
  readonly profileRoute = computed(() => (this.auth.isStaff() ? '/admin/profile' : '/client/profile'));
  readonly searchPlaceholder = computed(() =>
    this.auth.isStaff() ? 'Rechercher une réservation, un client…' : 'Rechercher dans mes réservations…'
  );

  readonly links = computed<NavLink[]>(() => {
    if (this.auth.isStaff()) {
      const items: NavLink[] = [
        { label: 'Tableau de bord', path: '/admin/dashboard', icon: 'dashboard' },
        { label: 'Parkings', path: '/admin/parkings', icon: 'parking' },
        { label: 'Places', path: '/admin/spots', icon: 'grid' },
        { label: 'Plans', path: '/admin/plans', icon: 'layers' },
        { label: 'Réservations', path: '/admin/reservations', icon: 'calendar' },
        { label: 'Finance', path: '/admin/finance', icon: 'wallet' }
      ];
      if (this.auth.isAdmin()) {
        items.push({ label: 'Utilisateurs', path: '/admin/users', icon: 'users' });
      }
      return items;
    }
    return [
      { label: 'Réserver', path: '/client', icon: 'parking' },
      { label: 'Mes réservations', path: '/client/reservations', icon: 'calendar' },
      { label: 'Mes paiements', path: '/client/payments', icon: 'wallet' }
    ];
  });

  ngOnInit(): void {
    this.subscription.add(
      this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
        this.closeMenus();
        this.mobileOpen.set(false);
        this.loadActivities();
      })
    );
    this.loadActivities();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  initials(value: string): string {
    return initials(value);
  }

  dateLabel(value?: string | null): string {
    return dateLabel(value);
  }

  timeAgo(value?: string | null): string {
    return timeAgo(value);
  }

  toggleSidebar(): void {
    if (window.innerWidth <= 1024) {
      this.mobileOpen.update((open) => !open);
      return;
    }
    this.collapsed.update((value) => {
      localStorage.setItem('pm_sidebar', value ? 'expanded' : 'collapsed');
      return !value;
    });
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update((value) => !value);
    this.notifOpen.set(false);
  }

  toggleNotifications(): void {
    this.notifOpen.update((value) => !value);
    this.userMenuOpen.set(false);
  }

  closeMenus(): void {
    this.userMenuOpen.set(false);
    this.notifOpen.set(false);
  }

  logout(): void {
    this.auth.logout();
  }

  refreshPage(): void {
    this.loadActivities();
    this.router.navigateByUrl(this.router.url, { skipLocationChange: true }).then(() => {
      void this.router.navigateByUrl(this.router.url);
    });
  }

  runSearch(): void {
    const term = this.searchTerm().trim();
    if (!term) {
      return;
    }
    const target = this.auth.isStaff() ? '/admin/reservations' : '/client/reservations';
    void this.router.navigate([target], { queryParams: { search: term } });
    this.searchTerm.set('');
  }

  private loadActivities(): void {
    if (!this.auth.isStaff()) {
      return;
    }
    this.dashboard.activity().subscribe({
      next: (activities) => this.activities.set(activities),
      error: () => this.activities.set([])
    });
  }
}
