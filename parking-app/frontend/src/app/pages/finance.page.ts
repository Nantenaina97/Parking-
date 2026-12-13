import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { dateTimeLabel, errorMessage, money, percent, statusClass, statusLabel } from '../core/api';
import { FinanceSummary, PageResponse, ParkingOption, Payment } from '../core/models';
import { ParkingService } from '../core/services/parking.service';
import { PaymentService } from '../core/services/payment.service';
import { ReservationService } from '../core/services/reservation.service';
import { ToastService } from '../core/services/toast.service';
import { LineChartComponent } from '../shared/charts';
import { IconComponent } from '../shared/icon.component';
import { ArPipe, ConfirmDialogComponent, EmptyStateComponent, StatCardComponent } from '../shared/ui';
import { PaginationComponent } from '../shared/ui';

@Component({
  selector: 'app-finance',
  imports: [
    FormsModule,
    IconComponent,
    ArPipe,
    StatCardComponent,
    EmptyStateComponent,
    PaginationComponent,
    ConfirmDialogComponent,
    LineChartComponent
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Gestion financière</h1>
        <p class="page-subtitle">Encaissements, validation des paiements et revenus par période.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-ghost" (click)="load()"><app-icon name="refresh" [size]="16" /> Actualiser</button>
      </div>
    </div>

    @if (summary(); as data) {
      <div class="stats-grid mb-4">
        <app-stat-card label="Revenus totaux" [value]="money(data.totalRevenue, true)" icon="wallet" tone="success"
          [foot]="data.paidCount + ' paiements encaissés'" />
        <app-stat-card label="Aujourd’hui" [value]="money(data.todayRevenue, true)" icon="trending" tone="default"
          [foot]="money(data.weekRevenue) + ' sur 7 jours'" />
        <app-stat-card label="Ce mois" [value]="money(data.monthRevenue, true)" icon="calendar" tone="accent"
          [foot]="'Cumul du mois en cours'" />
        <app-stat-card label="En attente" [value]="money(data.pendingAmount, true)" icon="clock" tone="danger"
          [foot]="data.pendingCount + ' paiement(s) à valider'" />
      </div>

      <div class="dash-grid mb-4">
        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Revenus des 7 derniers jours</div>
              <div class="card-subtitle">Uniquement les paiements validés</div>
            </div>
            <span class="chip active">{{ money(data.weekRevenue, true) }}</span>
          </div>
          <app-line-chart [points]="data.revenueSeries" color="#10B981" label="Revenus" />
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Revenus par parking</div>
              <div class="card-subtitle">Répartition des encaissements</div>
            </div>
          </div>
          @if (data.revenueByParking.length === 0) {
            <app-empty-state icon="parking" title="Aucun revenu" text="Les encaissements validés apparaîtront ici." />
          } @else {
            <div class="col" style="gap: 14px">
              @for (item of data.revenueByParking; track item.parkingId) {
                <div>
                  <div class="flex-between small mb-1">
                    <span class="bold" style="color: var(--primary)">{{ item.parkingName }}</span>
                    <span class="muted">{{ item.revenue | ar }}</span>
                  </div>
                  <div class="progress success">
                    <span [style.width.%]="share(item.revenue)"></span>
                  </div>
                  <div class="tiny muted mt-1">{{ item.payments }} paiement(s)</div>
                </div>
              }
            </div>
          }

          <div class="mt-4" style="border-top: 1px solid var(--border); padding-top: 14px">
            <div class="tiny muted mb-2">Moyens de paiement disponibles</div>
            <div class="flex flex-wrap" style="gap: 6px">
              @for (method of methods(); track method) {
                <span class="chip"><app-icon name="card" [size]="13" /> {{ label(method) }}</span>
              }
            </div>
          </div>
        </section>
      </div>
    }

    <section class="card" style="padding: 0; overflow: hidden">
      <div class="card-header" style="padding: 20px 22px 0">
        <div>
          <div class="card-title">Historique des paiements</div>
          <div class="card-subtitle">Chaque encaissement doit être validé par un gestionnaire.</div>
        </div>
        <span class="chip">{{ pageData()?.totalElements ?? 0 }} paiement(s)</span>
      </div>

      <div class="toolbar" style="padding: 0 22px 14px">
        <div class="search-field">
          <span class="search-icon"><app-icon name="search" [size]="17" /></span>
          <input class="input" type="search" placeholder="Référence paiement ou réservation…" [(ngModel)]="search" (ngModelChange)="onSearch()" />
        </div>
        <select class="select" [(ngModel)]="status" (ngModelChange)="onFilter()">
          <option value="">Tous les statuts</option>
          <option value="EN_ATTENTE">En attente</option>
          <option value="PAYE">Payés</option>
          <option value="REMBOURSE">Remboursés</option>
          <option value="ANNULE">Annulés</option>
        </select>
        <select class="select" [(ngModel)]="method" (ngModelChange)="onFilter()">
          <option value="">Tous les moyens</option>
          @for (item of methods(); track item) {
            <option [value]="item">{{ label(item) }}</option>
          }
        </select>
        <select class="select" [(ngModel)]="parkingId" (ngModelChange)="onFilter()">
          <option value="">Tous les parkings</option>
          @for (parking of parkings(); track parking.id) {
            <option [value]="parking.id">{{ parking.name }}</option>
          }
        </select>
      </div>

      @if (loading()) {
        <div style="padding: 22px">
          @for (item of [1, 2, 3, 4]; track item) { <div class="skeleton skeleton-row"></div> }
        </div>
      } @else if (payments().length === 0) {
        <app-empty-state icon="wallet" title="Aucun paiement" text="Aucun paiement ne correspond à ces critères." />
      } @else {
        <div class="table-wrap" style="border: none; border-radius: 0">
          <table class="table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Réservation</th>
                <th>Client</th>
                <th>Montant</th>
                <th>Moyen</th>
                <th>Statut</th>
                <th>Encaissé le</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (payment of payments(); track payment.id) {
                <tr>
                  <td class="cell-strong nowrap">{{ payment.reference }}</td>
                  <td>
                    <div>{{ payment.reservationReference }}</div>
                    <div class="cell-sub">{{ payment.parkingName }} · {{ payment.plateNumber }}</div>
                  </td>
                  <td>{{ payment.userName }}</td>
                  <td class="cell-strong nowrap">{{ payment.amount | ar }}</td>
                  <td class="nowrap">{{ label(payment.method) }}</td>
                  <td><span class="badge {{ badge(payment.status) }}">{{ label(payment.status) }}</span></td>
                  <td class="nowrap">{{ payment.paidAt ? dateTime(payment.paidAt) : '—' }}</td>
                  <td>
                    <div class="actions">
                      @if (payment.status === 'EN_ATTENTE') {
                        <button type="button" class="btn btn-sm btn-success" (click)="validateTarget.set(payment)" title="Valider l'encaissement">
                          <app-icon name="check" [size]="14" /> Encaisser
                        </button>
                      }
                      @if (payment.status === 'PAYE') {
                        <button type="button" class="btn btn-sm btn-ghost" (click)="refundTarget.set(payment)" title="Rembourser">
                          <app-icon name="refresh" [size]="14" />
                        </button>
                      }
                      <button type="button" class="btn btn-sm btn-ghost" title="Facture PDF" (click)="downloadInvoice(payment)">
                        <app-icon name="download" [size]="14" />
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>

    <app-pagination
      [page]="pageData()?.page ?? 0"
      [totalPages]="pageData()?.totalPages ?? 0"
      [totalElements]="pageData()?.totalElements ?? 0"
      [size]="pageSize"
      (pageChange)="goToPage($event)"
    />

    <app-confirm-dialog
      [open]="validateTarget() !== null"
      title="Confirmer l'encaissement ?"
      [message]="'Vous confirmez avoir réellement reçu ' + (validateTarget()?.amount | ar) + ' par ' + label(validateTarget()?.method ?? '') + '. Le paiement passera au statut PAYÉ.'"
      confirmLabel="Confirmer l'encaissement"
      cancelLabel="Annuler"
      tone="primary"
      (confirmed)="confirmValidate()"
      (cancelled)="validateTarget.set(null)"
    />

    <app-confirm-dialog
      [open]="refundTarget() !== null"
      title="Rembourser ce paiement ?"
      [message]="'Le paiement ' + (refundTarget()?.reference ?? '') + ' (' + (refundTarget()?.amount | ar) + ') sera marqué comme remboursé.'"
      confirmLabel="Rembourser"
      (confirmed)="confirmRefund()"
      (cancelled)="refundTarget.set(null)"
    />
  `
})
export class FinancePage implements OnInit {
  private readonly paymentService = inject(PaymentService);
  private readonly parkingService = inject(ParkingService);
  private readonly reservationService = inject(ReservationService);
  private readonly toast = inject(ToastService);

  readonly summary = signal<FinanceSummary | null>(null);
  readonly payments = signal<Payment[]>([]);
  readonly pageData = signal<PageResponse<Payment> | null>(null);
  readonly parkings = signal<ParkingOption[]>([]);
  readonly methods = signal<string[]>([]);
  readonly loading = signal(true);
  readonly validateTarget = signal<Payment | null>(null);
  readonly refundTarget = signal<Payment | null>(null);

  search = '';
  status = '';
  method = '';
  parkingId = '';
  readonly page = signal(0);
  readonly pageSize = 10;
  private searchTimer: number | undefined;

  ngOnInit(): void {
    this.parkingService.options().subscribe({ next: (options) => this.parkings.set(options) });
    this.paymentService.methods().subscribe({ next: (methods) => this.methods.set(methods) });
    this.load();
  }

  load(): void {
    this.loadSummary();
    this.loadPayments();
  }

  private loadSummary(): void {
    this.paymentService.summary(this.parkingId ? Number(this.parkingId) : null).subscribe({
      next: (summary) => this.summary.set(summary),
      error: (error: Error) => this.toast.error(errorMessage(error))
    });
  }

  private loadPayments(): void {
    this.loading.set(true);
    this.paymentService
      .page({
        search: this.search,
        status: this.status,
        method: this.method,
        parkingId: this.parkingId ? Number(this.parkingId) : null,
        page: this.page(),
        size: this.pageSize
      })
      .subscribe({
        next: (response) => {
          this.payments.set(response.content);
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
      this.loadPayments();
    }, 320);
  }

  onFilter(): void {
    this.page.set(0);
    this.loadSummary();
    this.loadPayments();
  }

  goToPage(page: number): void {
    this.page.set(page);
    this.loadPayments();
  }

  confirmValidate(): void {
    const target = this.validateTarget();
    if (!target) return;
    this.paymentService.validate(target.id).subscribe({
      next: (payment) => {
        this.toast.success(`${money(payment.amount)} encaissés (${this.label(payment.method)}).`);
        this.validateTarget.set(null);
        this.load();
      },
      error: (error: Error) => {
        this.toast.error(errorMessage(error));
        this.validateTarget.set(null);
      }
    });
  }

  confirmRefund(): void {
    const target = this.refundTarget();
    if (!target) return;
    this.paymentService.refund(target.id).subscribe({
      next: () => {
        this.toast.success('Paiement remboursé.');
        this.refundTarget.set(null);
        this.load();
      },
      error: (error: Error) => {
        this.toast.error(errorMessage(error));
        this.refundTarget.set(null);
      }
    });
  }

  downloadInvoice(payment: Payment): void {
    this.reservationService.invoice(payment.reservationId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `facture-${payment.reservationReference}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (error: Error) => this.toast.error(errorMessage(error))
    });
  }

  share(revenue: number): number {
    const total = this.summary()?.totalRevenue ?? 0;
    return total > 0 ? Math.round((revenue / total) * 100) : 0;
  }

  money(value: number, compact = false): string {
    return money(value, compact);
  }

  dateTime(value: string): string {
    return dateTimeLabel(value);
  }

  label(value: string | null | undefined): string {
    return statusLabel(value);
  }

  badge(value: string): string {
    return statusClass(value);
  }

  percent(value: number): string {
    return percent(value);
  }
}
