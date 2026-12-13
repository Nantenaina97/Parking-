import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { dateLabel, errorMessage, initials, statusLabel } from '../core/api';
import { PageResponse, Role, User } from '../core/models';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { UserService } from '../core/services/user.service';
import { IconComponent } from '../shared/icon.component';
import { ConfirmDialogComponent, EmptyStateComponent, PaginationComponent } from '../shared/ui';

@Component({
  selector: 'app-users',
  imports: [FormsModule, IconComponent, PaginationComponent, ConfirmDialogComponent, EmptyStateComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Utilisateurs & rôles</h1>
        <p class="page-subtitle">Gérez les comptes, les rôles et l'accès à la plateforme.</p>
      </div>
      <div class="page-actions">
        <span class="chip"><app-icon name="users" [size]="13" /> {{ pageData()?.totalElements ?? 0 }} compte(s)</span>
      </div>
    </div>

    <div class="toolbar">
      <div class="search-field">
        <span class="search-icon"><app-icon name="search" [size]="17" /></span>
        <input class="input" type="search" placeholder="Nom, email…" [(ngModel)]="search" (ngModelChange)="onSearch()" />
      </div>
      <select class="select" [(ngModel)]="role" (ngModelChange)="onFilter()">
        <option value="">Tous les rôles</option>
        <option value="ADMIN">Administrateurs</option>
        <option value="GESTIONNAIRE">Gestionnaires</option>
        <option value="CLIENT">Clients</option>
      </select>
      <select class="select" [(ngModel)]="enabled" (ngModelChange)="onFilter()">
        <option value="">Tous les états</option>
        <option value="true">Actifs</option>
        <option value="false">Désactivés</option>
      </select>
      <div class="toolbar-spacer"></div>
      <span class="chip"><app-icon name="shield" [size]="13" /> Accès administrateur</span>
    </div>

    @if (loading()) {
      <div class="card">
        @for (item of [1, 2, 3, 4, 5]; track item) { <div class="skeleton skeleton-row"></div> }
      </div>
    } @else if (users().length === 0) {
      <div class="card">
        <app-empty-state icon="users" title="Aucun utilisateur" text="Aucun compte ne correspond à ces critères." />
      </div>
    } @else {
      <div class="card" style="padding: 0; overflow: hidden">
        <div class="table-wrap" style="border: none">
          <table class="table">
            <thead>
              <tr>
                <th>Utilisateur</th>
                <th>Contact</th>
                <th>Rôle</th>
                <th>Statut</th>
                <th>Inscription</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (user of users(); track user.id) {
                <tr>
                  <td>
                    <div class="flex" style="gap: 10px">
                      <div class="avatar" style="width: 34px; height: 34px; font-size: 11.5px">{{ initials(user.fullName) }}</div>
                      <div>
                        <div class="cell-strong">{{ user.fullName }}</div>
                        <div class="cell-sub">#{{ user.id }}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div>{{ user.email }}</div>
                    <div class="cell-sub">{{ user.phone || 'Téléphone non renseigné' }}</div>
                  </td>
                  <td>
                    <select class="select" style="height: 34px; min-width: 140px" [ngModel]="user.role" (ngModelChange)="changeRole(user, $event)" [disabled]="user.email === auth.user()?.email">
                      <option value="ADMIN">Administrateur</option>
                      <option value="GESTIONNAIRE">Gestionnaire</option>
                      <option value="CLIENT">Client</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      class="badge badge-plain {{ user.enabled ? 'badge-actif' : 'badge-inactif' }}"
                      style="border: none; cursor: pointer"
                      (click)="toggleStatus(user)"
                      [disabled]="user.email === auth.user()?.email"
                      [title]="user.enabled ? 'Désactiver le compte' : 'Activer le compte'"
                    >
                      {{ user.enabled ? 'Actif' : 'Désactivé' }}
                    </button>
                  </td>
                  <td class="nowrap">{{ date(user.createdAt) }}</td>
                  <td>
                    <div class="actions">
                      <button
                        type="button"
                        class="btn btn-sm btn-danger"
                        (click)="deleteTarget.set(user)"
                        [disabled]="user.email === auth.user()?.email"
                        title="Supprimer le compte"
                      >
                        <app-icon name="trash" [size]="14" />
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-pagination
        [page]="pageData()?.page ?? 0"
        [totalPages]="pageData()?.totalPages ?? 0"
        [totalElements]="pageData()?.totalElements ?? 0"
        [size]="pageSize"
        (pageChange)="goToPage($event)"
      />
    }

    <app-confirm-dialog
      [open]="deleteTarget() !== null"
      title="Supprimer ce compte ?"
      [message]="'Le compte de ' + (deleteTarget()?.fullName ?? '') + ' (' + (deleteTarget()?.email ?? '') + ') sera définitivement supprimé.'"
      confirmLabel="Supprimer le compte"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    />
  `
})
export class UsersPage implements OnInit {
  private readonly userService = inject(UserService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly users = signal<User[]>([]);
  readonly pageData = signal<PageResponse<User> | null>(null);
  readonly loading = signal(true);
  readonly deleteTarget = signal<User | null>(null);
  readonly page = signal(0);
  readonly pageSize = 10;

  search = '';
  role = '';
  enabled = '';
  private searchTimer: number | undefined;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.userService
      .page({
        search: this.search,
        role: this.role,
        enabled: this.enabled === '' ? null : this.enabled === 'true',
        page: this.page(),
        size: this.pageSize
      })
      .subscribe({
        next: (response) => {
          this.users.set(response.content);
          this.pageData.set(response);
          this.loading.set(false);
        },
        error: (error: Error) => {
          this.loading.set(false);
          this.toast.error(errorMessage(error));
        }
      });
  }

  onSearch(): void {
    window.clearTimeout(this.searchTimer);
    this.searchTimer = window.setTimeout(() => {
      this.page.set(0);
      this.load();
    }, 320);
  }

  onFilter(): void {
    this.page.set(0);
    this.load();
  }

  goToPage(page: number): void {
    this.page.set(page);
    this.load();
  }

  changeRole(user: User, role: Role | string): void {
    this.userService.changeRole(user.id, role as Role).subscribe({
      next: (updated) => {
        this.toast.success(`Rôle de ${updated.fullName} : ${statusLabel(updated.role)}.`);
        if (updated.email === this.auth.user()?.email) {
          this.auth.syncSession(updated);
        }
        this.load();
      },
      error: (error: Error) => {
        this.toast.error(errorMessage(error));
        this.load();
      }
    });
  }

  toggleStatus(user: User): void {
    this.userService.changeStatus(user.id, !user.enabled).subscribe({
      next: (updated) => {
        this.toast.success(`Compte ${updated.enabled ? 'activé' : 'désactivé'}.`);
        this.load();
      },
      error: (error: Error) => this.toast.error(errorMessage(error))
    });
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;
    this.userService.remove(target.id).subscribe({
      next: () => {
        this.toast.success('Compte supprimé.');
        this.deleteTarget.set(null);
        this.load();
      },
      error: (error: Error) => {
        this.toast.error(errorMessage(error));
        this.deleteTarget.set(null);
      }
    });
  }

  initials(name: string): string {
    return initials(name);
  }

  date(value: string): string {
    return dateLabel(value);
  }
}
