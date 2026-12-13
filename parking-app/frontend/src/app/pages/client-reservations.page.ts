import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { dateTimeLabel, errorMessage, money, statusClass, statusLabel } from '../core/api';
import { Reservation } from '../core/models';
import { ReservationService } from '../core/services/reservation.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';
import { ArPipe, ConfirmDialogComponent, EmptyStateComponent } from '../shared/ui';

@Component({
  selector: 'app-client-reservations',
  imports: [RouterLink, IconComponent, ArPipe, ConfirmDialogComponent, EmptyStateComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Mes réservations</h1>
        <p class="page-subtitle">Suivez vos réservations, annulez si nécessaire et téléchargez vos factures.</p>
      </div>
      <div class="page-actions">
        <a routerLink="/client" class="btn btn-primary"><app-icon name="plus" [size]="17" /> Nouvelle réservation</a>
      </div>
    </div>

    <div class="tabs">
      @for (tab of tabs; track tab.value) {
        <button type="button" class="tab" [class.active]="filter() === tab.value" (click)="filter.set(tab.value)">
          {{ tab.label }}
          <span class="chip" style="margin-left: 6px">{{ count(tab.value) }}</span>
        </button>
      }
    </div>

    @if (search()) {
      <div class="alert alert-info mb-3">
        <app-icon name="search" [size]="16" />
        <span>Filtre actif : « {{ search() }} »</span>
        <button type="button" class="btn btn-sm btn-ghost" style="margin-left: auto" (click)="clearSearch()">Effacer</button>
      </div>
    }

    @if (loading()) {
      <div class="card">
        @for (item of [1, 2, 3]; track item) { <div class="skeleton skeleton-row"></div> }
      </div>
    } @else if (visible().length === 0) {
      <div class="card">
        <app-empty-state icon="calendar" title="Aucune réservation" text="Vous n'avez aucune réservation dans cette catégorie.">
          <a routerLink="/client" class="btn btn-primary btn-sm"><app-icon name="parking" [size]="15" /> Voir les parkings</a>
        </app-empty-state>
      </div>
    } @else {
      <div class="grid grid-2">
        @for (reservation of visible(); track reservation.id) {
          <article class="card card-hover">
            <div class="card-header">
              <div>
                <div class="parking-name">{{ reservation.parkingName }}</div>
                <div class="parking-address">
                  <app-icon name="grid" [size]="13" /> Place {{ reservation.spotCode }} · {{ reservation.plateNumber }}
                </div>
              </div>
              <span class="badge {{ badge(reservation.status) }}">{{ label(reservation.status) }}</span>
            </div>

            <div class="kv">
              <div class="kv-row"><span class="kv-label">Référence</span><span class="kv-value">{{ reservation.reference }}</span></div>
              <div class="kv-row"><span class="kv-label">Arrivée</span><span class="kv-value">{{ dateTime(reservation.startTime) }}</span></div>
              <div class="kv-row"><span class="kv-label">Départ</span><span class="kv-value">{{ dateTime(reservation.endTime) }}</span></div>
              <div class="kv-row"><span class="kv-label">Montant</span><span class="kv-value">{{ reservation.amount | ar }}</span></div>
              <div class="kv-row">
                <span class="kv-label">Paiement</span>
                <span class="badge {{ reservation.paymentStatus ? badge(reservation.paymentStatus) : 'badge-neutral' }}">
                  {{ reservation.paymentStatus ? label(reservation.paymentStatus) : 'Non défini' }}
                </span>
              </div>
            </div>

            <div class="flex mt-4" style="gap: 8px; flex-wrap: wrap">
              <button type="button" class="btn btn-sm btn-ghost" (click)="downloadInvoice(reservation)">
                <app-icon name="download" [size]="14" /> Facture PDF
              </button>
              @if (reservation.status === 'EN_ATTENTE' || reservation.status === 'CONFIRMEE') {
                <button type="button" class="btn btn-sm btn-danger" (click)="cancelTarget.set(reservation)">
                  <app-icon name="x" [size]="14" /> Annuler
                </button>
              }
              @if (reservation.paymentStatus === 'EN_ATTENTE' && reservation.status !== 'ANNULEE') {
                <a routerLink="/client/payments" class="btn btn-sm btn-soft">
                  <app-icon name="wallet" [size]="14" /> Payer
                </a>
              }
            </div>
          </article>
        }
      </div>
    }

    <app-confirm-dialog
      [open]="cancelTarget() !== null"
      title="Annuler cette réservation ?"
      [message]="'La réservation ' + (cancelTarget()?.reference ?? '') + ' sera annulée et la place sera libérée.'"
      confirmLabel="Annuler la réservation"
      cancelLabel="Conserver"
      (confirmed)="confirmCancel()"
      (cancelled)="cancelTarget.set(null)"
    />
  `
})
export class ClientReservationsPage implements OnInit {
  private readonly reservationService = inject(ReservationService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  readonly reservations = signal<Reservation[]>([]);
  readonly loading = signal(true);
  readonly filter = signal('');
  readonly search = signal('');
  readonly cancelTarget = signal<Reservation | null>(null);

  readonly tabs = [
    { label: 'Toutes', value: '' },
    { label: 'À venir', value: 'A_VENIR' },
    { label: 'En cours', value: 'EN_COURS' },
    { label: 'Terminées', value: 'TERMINEE' },
    { label: 'Annulées', value: 'ANNULEE' }
  ];

  ngOnInit(): void {
    const search = this.route.snapshot.queryParamMap.get('search');
    if (search) {
      this.search.set(search.toLowerCase());
    }
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.reservationService.my().subscribe({
      next: (reservations) => {
        this.reservations.set(reservations);
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.loading.set(false);
        this.toast.error(errorMessage(error));
      }
    });
  }

  visible(): Reservation[] {
    const filter = this.filter();
    const term = this.search();
    return this.reservations().filter((reservation) => {
      const matchesFilter =
        !filter ||
        (filter === 'A_VENIR'
          ? reservation.status === 'EN_ATTENTE' || reservation.status === 'CONFIRMEE'
          : reservation.status === filter);
      const matchesSearch =
        !term ||
        reservation.reference.toLowerCase().includes(term) ||
        reservation.plateNumber.toLowerCase().includes(term) ||
        reservation.parkingName.toLowerCase().includes(term);
      return matchesFilter && matchesSearch;
    });
  }

  count(value: string): number {
    if (!value) return this.reservations().length;
    if (value === 'A_VENIR') {
      return this.reservations().filter((r) => r.status === 'EN_ATTENTE' || r.status === 'CONFIRMEE').length;
    }
    return this.reservations().filter((r) => r.status === value).length;
  }

  clearSearch(): void {
    this.search.set('');
  }

  confirmCancel(): void {
    const target = this.cancelTarget();
    if (!target) return;
    this.reservationService.cancel(target.id).subscribe({
      next: () => {
        this.toast.success('Réservation annulée.');
        this.cancelTarget.set(null);
        this.load();
      },
      error: (error: Error) => {
        this.toast.error(errorMessage(error));
        this.cancelTarget.set(null);
      }
    });
  }

  downloadInvoice(reservation: Reservation): void {
    this.reservationService.invoice(reservation.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `facture-${reservation.reference}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
        this.toast.success(`Facture ${reservation.reference} téléchargée.`);
      },
      error: (error: Error) => this.toast.error(errorMessage(error))
    });
  }

  dateTime(value: string): string {
    return dateTimeLabel(value);
  }

  label(value: string): string {
    return statusLabel(value);
  }

  badge(value: string): string {
    return statusClass(value);
  }

  money(value: number): string {
    return money(value);
  }
}
