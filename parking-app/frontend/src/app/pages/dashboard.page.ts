import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { dateTimeLabel, money, percent, statusClass, statusLabel, timeAgo } from '../core/api';
import { DashboardStats } from '../core/models';
import { DashboardService } from '../core/services/dashboard.service';
import { ToastService } from '../core/services/toast.service';
import { BarChartComponent, DonutChartComponent, DonutSegment, LineChartComponent } from '../shared/charts';
import { IconComponent } from '../shared/icon.component';
import { ArPipe, EmptyStateComponent, StatCardComponent } from '../shared/ui';

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    IconComponent,
    StatCardComponent,
    EmptyStateComponent,
    ArPipe,
    LineChartComponent,
    BarChartComponent,
    DonutChartComponent
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Tableau de bord</h1>
        <p class="page-subtitle">Vue d'ensemble de l'activité — {{ today }}</p>
      </div>
      <div class="page-actions">
        <a routerLink="/admin/parkings" class="btn btn-ghost"><app-icon name="parking" [size]="17" /> Parkings</a>
        <a routerLink="/admin/reservations" class="btn btn-primary"><app-icon name="plus" [size]="17" /> Nouvelle réservation</a>
      </div>
    </div>

    @if (loading()) {
      <div class="stats-grid mb-4">
        @for (item of [1, 2, 3, 4]; track item) {
          <div class="card"><div class="skeleton skeleton-line" style="width: 45%"></div><div class="skeleton mt-3" style="height: 30px; width: 65%"></div></div>
        }
      </div>
      <div class="dash-grid">
        <div class="card"><div class="skeleton" style="height: 230px"></div></div>
        <div class="card"><div class="skeleton" style="height: 230px"></div></div>
      </div>
    } @else if (error()) {
      <div class="alert alert-danger">
        <app-icon name="alert" [size]="18" />
        <div class="grow">{{ error() }}</div>
        <button type="button" class="btn btn-sm btn-ghost" (click)="load()">Réessayer</button>
      </div>
    } @else if (stats(); as data) {
      <div class="stats-grid mb-4">
        <app-stat-card label="Parkings" [value]="data.totalParkings" icon="parking" tone="default"
          [foot]="data.totalSpots + ' places au total'" />
        <app-stat-card label="Places libres" [value]="data.freeSpots" icon="check-circle" tone="success"
          [foot]="data.occupiedSpots + ' occupées · ' + data.reservedSpots + ' réservées'" />
        <app-stat-card label="Réservations actives" [value]="data.activeReservations" icon="calendar" tone="accent"
          [foot]="data.totalReservations + ' réservations depuis le lancement'" />
        <app-stat-card label="Taux d'occupation" [value]="percent(data.occupancyRate)" icon="gauge" tone="navy"
          [foot]="'Sur ' + data.totalSpots + ' places'" />
        <app-stat-card label="Revenus totaux" [value]="money(data.totalRevenue, true)" icon="wallet" tone="success"
          [foot]="money(data.todayRevenue) + ' aujourd’hui'" />
        <app-stat-card label="Revenus du mois" [value]="money(data.monthRevenue, true)" icon="trending" tone="default"
          [foot]="money(data.weekRevenue) + ' sur 7 jours'" />
        <app-stat-card label="Clients inscrits" [value]="data.totalClients" icon="users" tone="accent"
          [foot]="data.totalUsers + ' utilisateurs au total'" />
        <app-stat-card label="Places occupées" [value]="data.occupiedSpots" icon="car" tone="danger"
          [foot]="data.reservedSpots + ' réservées en attente d’entrée'" />
      </div>

      <div class="dash-grid mb-4">
        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Évolution des revenus</div>
              <div class="card-subtitle">Encaissements validés sur les 7 derniers jours</div>
            </div>
            <span class="chip active"><app-icon name="wallet" [size]="13" /> {{ money(data.weekRevenue, true) }}</span>
          </div>
          <app-line-chart [points]="data.revenueSeries" color="#2563EB" label="Revenus" />
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Occupation globale</div>
              <div class="card-subtitle">Répartition des places en temps réel</div>
            </div>
          </div>
          <app-donut-chart
            [segments]="segments()"
            [centerValue]="percent(data.occupancyRate)"
            centerLabel="Occupé"
            label="Répartition des places"
          />
          <div class="progress mt-3">
            <span [style.width.%]="data.occupancyRate"></span>
          </div>
          <div class="flex-between mt-2 small muted">
            <span>{{ data.occupiedSpots + data.reservedSpots }} places utilisées</span>
            <span>{{ data.totalSpots }} au total</span>
          </div>
        </section>
      </div>

      <div class="dash-grid mb-4">
        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Réservations créées</div>
              <div class="card-subtitle">Volume quotidien sur 7 jours</div>
            </div>
          </div>
          <app-bar-chart [points]="data.reservationSeries" color="#F59E0B" label="Réservations par jour" />
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Occupation par parking</div>
              <div class="card-subtitle">Taux d'utilisation des places</div>
            </div>
          </div>
          @if (data.parkingStats.length === 0) {
            <app-empty-state icon="parking" title="Aucun parking" text="Créez un parking pour suivre son occupation." />
          } @else {
            <div class="col" style="gap: 16px">
              @for (parking of data.parkingStats; track parking.id) {
                <div>
                  <div class="flex-between small mb-1">
                    <span class="bold" style="color: var(--primary)">{{ parking.name }}</span>
                    <span class="muted">{{ percent(parking.occupancyRate) }} · {{ parking.reservations }} rés.</span>
                  </div>
                  <div class="progress" [class.danger]="parking.occupancyRate > 85" [class.success]="parking.occupancyRate < 40">
                    <span [style.width.%]="parking.occupancyRate"></span>
                  </div>
                  <div class="tiny muted mt-1">{{ parking.freeSpots }} libres · {{ parking.occupiedSpots }} occupées · {{ parking.reservedSpots }} réservées</div>
                </div>
              }
            </div>
          }
        </section>
      </div>

      <div class="dash-grid mb-4">
        <section class="card" style="padding: 0; overflow: hidden">
          <div class="card-header" style="padding: 20px 22px 0; margin-bottom: 14px">
            <div>
              <div class="card-title">Dernières réservations</div>
              <div class="card-subtitle">Les 10 réservations les plus récentes</div>
            </div>
            <a routerLink="/admin/reservations" class="btn btn-sm btn-ghost">Tout voir <app-icon name="arrow-right" [size]="14" /></a>
          </div>
          @if (data.latestReservations.length === 0) {
            <app-empty-state icon="calendar" title="Aucune réservation" text="Les nouvelles réservations apparaîtront ici." />
          } @else {
            <div class="table-wrap" style="border: none; border-radius: 0">
              <table class="table">
                <thead>
                  <tr>
                    <th>Référence</th>
                    <th>Client</th>
                    <th>Place</th>
                    <th>Période</th>
                    <th>Montant</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  @for (reservation of data.latestReservations; track reservation.id) {
                    <tr>
                      <td class="cell-strong">{{ reservation.reference }}</td>
                      <td>
                        <div>{{ reservation.userName }}</div>
                        <div class="cell-sub">{{ reservation.plateNumber }}</div>
                      </td>
                      <td>
                        <div>{{ reservation.spotCode }}</div>
                        <div class="cell-sub">{{ reservation.parkingName }}</div>
                      </td>
                      <td class="nowrap">
                        <div>{{ dateTime(reservation.startTime) }}</div>
                        <div class="cell-sub">{{ dateTime(reservation.endTime) }}</div>
                      </td>
                      <td class="cell-strong nowrap">{{ reservation.amount | ar }}</td>
                      <td><span class="badge {{ badge(reservation.status) }}">{{ label(reservation.status) }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Activités récentes</div>
              <div class="card-subtitle">Journal des opérations</div>
            </div>
          </div>
          @if (data.activities.length === 0) {
            <app-empty-state icon="activity" title="Aucune activité" text="Les événements de la plateforme apparaîtront ici." />
          } @else {
            <div class="timeline">
              @for (activity of data.activities; track activity.id) {
                <div class="timeline-item">
                  <div class="timeline-icon {{ activityTone(activity.type) }}">
                    <app-icon [name]="activityIcon(activity.type)" [size]="15" />
                  </div>
                  <div>
                    <div class="timeline-title">{{ activity.title }}</div>
                    <div class="timeline-desc">{{ activity.description }}</div>
                    <div class="timeline-time">{{ timeAgo(activity.createdAt) }} · {{ activity.actor }}</div>
                  </div>
                </div>
              }
            </div>
          }
        </section>
      </div>

      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Performance par parking</div>
            <div class="card-subtitle">Places, réservations et revenus</div>
          </div>
        </div>
        @if (data.parkingStats.length === 0) {
          <app-empty-state icon="building" title="Aucun parking enregistré" text="Ajoutez votre premier parking pour démarrer.">
            <a routerLink="/admin/parkings" class="btn btn-primary btn-sm">Créer un parking</a>
          </app-empty-state>
        } @else {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Parking</th>
                  <th>Places</th>
                  <th>Libres</th>
                  <th>Occupées</th>
                  <th>Réservées</th>
                  <th>Occupation</th>
                  <th>Réservations</th>
                  <th>Revenus</th>
                </tr>
              </thead>
              <tbody>
                @for (parking of data.parkingStats; track parking.id) {
                  <tr>
                    <td>
                      <div class="cell-strong">{{ parking.name }}</div>
                      <div class="cell-sub">{{ parking.city || 'Antananarivo' }}</div>
                    </td>
                    <td>{{ parking.totalSpots }}</td>
                    <td><span class="badge badge-free">{{ parking.freeSpots }}</span></td>
                    <td><span class="badge badge-occupee">{{ parking.occupiedSpots }}</span></td>
                    <td><span class="badge badge-reservee">{{ parking.reservedSpots }}</span></td>
                    <td style="min-width: 140px">
                      <div class="flex" style="gap: 8px">
                        <div class="progress grow"><span [style.width.%]="parking.occupancyRate"></span></div>
                        <span class="tiny bold">{{ percent(parking.occupancyRate) }}</span>
                      </div>
                    </td>
                    <td>{{ parking.reservations }}</td>
                    <td class="cell-strong nowrap">{{ parking.revenue | ar: true }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }
  `
})
export class DashboardPage implements OnInit {
  private readonly dashboard = inject(DashboardService);
  private readonly toast = inject(ToastService);

  readonly stats = signal<DashboardStats | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  readonly segments = computed<DonutSegment[]>(() => {
    const data = this.stats();
    if (!data) return [];
    return [
      { label: 'Libres', value: data.freeSpots, color: '#10B981' },
      { label: 'Occupées', value: data.occupiedSpots, color: '#EF4444' },
      { label: 'Réservées', value: data.reservedSpots, color: '#F59E0B' }
    ];
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.dashboard.stats().subscribe({
      next: (stats) => {
        this.stats.set(stats);
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.loading.set(false);
        this.error.set(error.message || 'Impossible de charger le tableau de bord.');
        this.toast.error(this.error());
      }
    });
  }

  money(value: number, compact = false): string {
    return money(value, compact);
  }

  percent(value: number): string {
    return percent(value);
  }

  dateTime(value: string): string {
    return dateTimeLabel(value);
  }

  timeAgo(value: string): string {
    return timeAgo(value);
  }

  label(status: string): string {
    return statusLabel(status);
  }

  badge(status: string): string {
    return statusClass(status);
  }

  activityIcon(type: string): string {
    switch (type) {
      case 'PAIEMENT':
        return 'wallet';
      case 'RESERVATION':
        return 'calendar';
      case 'PARKING':
        return 'parking';
      case 'PLACE':
        return 'grid';
      case 'UTILISATEUR':
        return 'users';
      default:
        return 'activity';
    }
  }

  activityTone(type: string): string {
    switch (type) {
      case 'PAIEMENT':
        return 'success';
      case 'RESERVATION':
        return 'accent';
      case 'UTILISATEUR':
        return 'accent';
      default:
        return '';
    }
  }
}
