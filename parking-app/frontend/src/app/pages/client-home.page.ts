import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { dateTimeLabel, errorMessage, money, statusLabel, toLocalInput } from '../core/api';
import { Parking, Reservation, Spot } from '../core/models';
import { AuthService } from '../core/services/auth.service';
import { ParkingService } from '../core/services/parking.service';
import { ReservationService } from '../core/services/reservation.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';
import { ArPipe, EmptyStateComponent, ModalComponent, StatCardComponent } from '../shared/ui';

@Component({
  selector: 'app-client-home',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    IconComponent,
    ArPipe,
    StatCardComponent,
    EmptyStateComponent,
    ModalComponent
  ],
  template: `
    <div class="hero">
      <span class="chip" style="background: rgba(255, 255, 255, 0.14); color: #e2e8f0">
        <app-icon name="star" [size]="13" /> Espace client
      </span>
      <h1 class="mt-3">Bonjour {{ auth.user()?.firstName }}, où souhaitez-vous stationner ?</h1>
      <p>Choisissez un parking, un créneau : nous vérifions la disponibilité en temps réel et calculons le montant exact.</p>
      <div class="hero-actions">
        <a routerLink="/client/reservations" class="btn btn-ghost">
          <app-icon name="calendar" [size]="16" /> Mes réservations
        </a>
        <a routerLink="/client/payments" class="btn btn-ghost">
          <app-icon name="wallet" [size]="16" /> Mes paiements
        </a>
      </div>
    </div>

    <div class="stats-grid mb-4">
      <app-stat-card label="Réservations à venir" [value]="upcoming().length" icon="calendar" tone="default"
        [foot]="upcoming().length ? 'Prochaine : ' + shortDate(upcoming()[0].startTime) : 'Aucune réservation à venir'" />
      <app-stat-card label="En cours" [value]="running().length" icon="car" tone="accent"
        [foot]="running().length ? 'Véhicule stationné' : 'Aucun stationnement en cours'" />
      <app-stat-card label="Historique" [value]="completed().length" icon="check-circle" tone="success"
        [foot]="'Réservations terminées'" />
      <app-stat-card label="Dépenses" [value]="spent() | ar: true" icon="wallet" tone="navy"
        [foot]="'Sur les réservations terminées'" />
    </div>

    <div class="flex-between mb-3">
      <div>
        <h2>Parkings disponibles</h2>
        <p class="muted small">{{ parkings().length }} parking(s) ouvert(s) à la réservation</p>
      </div>
      <a routerLink="/client/reservations" class="btn btn-sm btn-ghost">Voir mes réservations <app-icon name="arrow-right" [size]="14" /></a>
    </div>

    @if (loading()) {
      <div class="grid grid-auto">
        @for (item of [1, 2, 3]; track item) { <div class="card"><div class="skeleton skeleton-card"></div></div> }
      </div>
    } @else if (parkings().length === 0) {
      <div class="card">
        <app-empty-state icon="parking" title="Aucun parking disponible" text="Aucun parking n'est ouvert à la réservation pour le moment." />
      </div>
    } @else {
      <div class="grid grid-auto">
        @for (parking of parkings(); track parking.id) {
          <article class="card card-hover parking-card">
            <div class="parking-head">
              <div class="flex" style="align-items: flex-start">
                <div class="parking-icon"><app-icon name="parking" [size]="23" /></div>
                <div>
                  <div class="parking-name">{{ parking.name }}</div>
                  <div class="parking-address"><app-icon name="map-pin" [size]="13" /> {{ parking.address }}@if (parking.city) {, {{ parking.city }}}</div>
                </div>
              </div>
              <span class="badge {{ parking.freeSpots > 0 ? 'badge-free' : 'badge-occupee' }}">
                {{ parking.freeSpots > 0 ? parking.freeSpots + ' libres' : 'Complet' }}
              </span>
            </div>

            @if (parking.description) {
              <p class="muted small">{{ parking.description }}</p>
            }

            <div class="parking-metrics">
              <div class="metric"><div class="m-label">Places</div><div class="m-value">{{ parking.spotCount }}</div></div>
              <div class="metric"><div class="m-label">Libres</div><div class="m-value text-success">{{ parking.freeSpots }}</div></div>
              <div class="metric"><div class="m-label">Occupation</div><div class="m-value">{{ parking.occupancyRate }}%</div></div>
            </div>

            <div class="parking-tariffs">
              <span>Horaire : <strong>{{ parking.hourlyRate | ar }}</strong></span>
              @if (parking.dailyRate) { <span>Journalier : <strong>{{ parking.dailyRate | ar }}</strong></span> }
            </div>

            <div class="flex-between" style="border-top: 1px solid var(--border); padding-top: 12px">
              <span class="tiny muted">Ouvert {{ (parking.openingTime || '06:00').slice(0, 5) }} – {{ (parking.closingTime || '22:00').slice(0, 5) }}</span>
              <button type="button" class="btn btn-primary btn-sm" (click)="openBooking(parking)" [disabled]="parking.freeSpots === 0">
                <app-icon name="calendar" [size]="15" /> Réserver
              </button>
            </div>
          </article>
        }
      </div>
    }

    @if (bookingParking(); as parking) {
      <app-modal title="Réserver une place" [subtitle]="parking.name + ' — ' + parking.address" (closed)="closeBooking()">
        <form [formGroup]="form" (ngSubmit)="submit()" id="client-booking">
          <div class="form-grid">
            <div class="field">
              <label class="label" for="c-start">Arrivée *</label>
              <input id="c-start" type="datetime-local" class="input" formControlName="startTime" (change)="refreshAvailability()" />
            </div>
            <div class="field">
              <label class="label" for="c-end">Départ *</label>
              <input id="c-end" type="datetime-local" class="input" formControlName="endTime" (change)="refreshAvailability()" />
            </div>
            <div class="field span-2">
              <label class="label">Place disponible *</label>
              <div class="flex" style="gap: 8px">
                <select class="select grow" formControlName="spotId">
                  <option value="">Sélectionner une place</option>
                  @for (spot of availableSpots(); track spot.id) {
                    <option [value]="spot.id">{{ spot.code }} — {{ label(spot.type) }}</option>
                  }
                </select>
                <button type="button" class="btn btn-soft" (click)="refreshAvailability()" [disabled]="loadingSpots()">
                  @if (loadingSpots()) { <span class="spinner"></span> } @else { <app-icon name="refresh" [size]="16" /> }
                </button>
              </div>
              @if (availabilityMessage()) {
                <span class="tiny" [class.text-danger]="availableSpots().length === 0" [class.text-success]="availableSpots().length > 0">{{ availabilityMessage() }}</span>
              }
            </div>
            <div class="field">
              <label class="label" for="c-plate">Plaque d'immatriculation *</label>
              <input id="c-plate" class="input" formControlName="plateNumber" placeholder="1234 TAA" style="text-transform: uppercase" />
            </div>
            <div class="field">
              <label class="label">Montant estimé</label>
              <div class="input flex" style="background: #f8fafc; font-weight: 700; color: var(--primary)">{{ estimate() | ar }}</div>
            </div>
            <div class="field span-2">
              <label class="label" for="c-notes">Notes (optionnel)</label>
              <textarea id="c-notes" class="textarea" formControlName="notes" placeholder="Précisions…"></textarea>
            </div>
          </div>
          @if (formError()) {
            <div class="alert alert-danger mt-3"><app-icon name="alert" [size]="16" /><span>{{ formError() }}</span></div>
          }
          <div class="alert alert-info mt-3">
            <app-icon name="info" [size]="16" />
            <span>Votre réservation sera enregistrée « en attente » puis confirmée par le gestionnaire du parking.</span>
          </div>
        </form>
        <div footer class="flex" style="gap: 10px">
          <button type="button" class="btn btn-ghost" (click)="closeBooking()">Annuler</button>
          <button type="submit" form="client-booking" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) { <span class="spinner light"></span> Réservation… } @else { Confirmer la réservation }
          </button>
        </div>
      </app-modal>
    }
  `
})
export class ClientHomePage implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly parkingService = inject(ParkingService);
  private readonly reservationService = inject(ReservationService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly parkings = signal<Parking[]>([]);
  readonly mine = signal<Reservation[]>([]);
  readonly availableSpots = signal<Spot[]>([]);
  readonly loading = signal(true);
  readonly loadingSpots = signal(false);
  readonly availabilityMessage = signal('');
  readonly saving = signal(false);
  readonly formError = signal('');
  readonly bookingParking = signal<Parking | null>(null);
  readonly estimate = signal(0);

  private sub: Subscription | undefined;

  readonly upcoming = signal<Reservation[]>([]);
  readonly running = signal<Reservation[]>([]);
  readonly completed = signal<Reservation[]>([]);
  readonly spent = signal(0);

  readonly form = this.fb.nonNullable.group({
    spotId: ['', Validators.required],
    plateNumber: ['', [Validators.required, Validators.maxLength(20)]],
    startTime: ['', Validators.required],
    endTime: ['', Validators.required],
    notes: ['']
  });

  ngOnInit(): void {
    this.parkingService.publicList().subscribe({
      next: (parkings) => {
        this.parkings.set(parkings);
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.loading.set(false);
        this.toast.error(errorMessage(error));
      }
    });
    this.loadMine();
    this.sub = this.form.valueChanges.subscribe(() => this.recomputeEstimate());
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  private loadMine(): void {
    this.reservationService.my().subscribe({
      next: (reservations) => {
        this.mine.set(reservations);
        this.upcoming.set(
          reservations.filter((item) => item.status === 'EN_ATTENTE' || item.status === 'CONFIRMEE')
        );
        this.running.set(reservations.filter((item) => item.status === 'EN_COURS'));
        const completed = reservations.filter((item) => item.status === 'TERMINEE');
        this.completed.set(completed);
        this.spent.set(completed.reduce((sum, item) => sum + item.amount, 0));
      }
    });
  }

  openBooking(parking: Parking): void {
    this.bookingParking.set(parking);
    this.formError.set('');
    this.availableSpots.set([]);
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + 2 * 3600 * 1000);
    this.form.reset({
      spotId: '',
      plateNumber: '',
      startTime: toLocalInput(start),
      endTime: toLocalInput(end),
      notes: ''
    });
    this.recomputeEstimate();
    this.refreshAvailability();
  }

  closeBooking(): void {
    this.bookingParking.set(null);
  }

  refreshAvailability(): void {
    const parking = this.bookingParking();
    if (!parking) return;
    const start = this.form.controls.startTime.value;
    const end = this.form.controls.endTime.value;
    if (!start || !end) return;
    if (new Date(end) <= new Date(start)) {
      this.availabilityMessage.set('La date de départ doit être postérieure à l’arrivée.');
      this.availableSpots.set([]);
      return;
    }
    this.loadingSpots.set(true);
    this.reservationService.availability(parking.id, this.apiDate(start), this.apiDate(end)).subscribe({
      next: (spots) => {
        this.availableSpots.set(spots);
        this.loadingSpots.set(false);
        this.availabilityMessage.set(
          spots.length === 0 ? 'Aucune place libre sur ce créneau.' : `${spots.length} place(s) disponible(s).`
        );
        if (spots.length > 0) {
          this.form.patchValue({ spotId: String(spots[0].id) }, { emitEvent: false });
        }
        this.recomputeEstimate();
      },
      error: (error: Error) => {
        this.loadingSpots.set(false);
        this.availabilityMessage.set(errorMessage(error));
      }
    });
  }

  recomputeEstimate(): void {
    const parking = this.bookingParking();
    const start = this.form.controls.startTime.value;
    const end = this.form.controls.endTime.value;
    if (!parking || !start || !end) {
      this.estimate.set(0);
      return;
    }
    const minutes = (new Date(end).getTime() - new Date(start).getTime()) / 60000;
    if (minutes <= 0) {
      this.estimate.set(0);
      return;
    }
    const spot = this.availableSpots().find((item) => item.id === Number(this.form.controls.spotId.value));
    const rate = spot?.hourlyRate ?? parking.hourlyRate;
    let total = rate * Math.ceil(minutes / 60);
    if (parking.dailyRate) {
      total = Math.min(total, parking.dailyRate * Math.max(1, Math.ceil(minutes / 1440)));
    }
    this.estimate.set(Math.round(total));
  }

  submit(): void {
    const parking = this.bookingParking();
    if (!parking || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.saving.set(true);
    this.formError.set('');
    this.reservationService
      .create({
        parkingId: parking.id,
        spotId: Number(raw.spotId),
        plateNumber: raw.plateNumber.trim().toUpperCase(),
        startTime: this.apiDate(raw.startTime),
        endTime: this.apiDate(raw.endTime),
        notes: raw.notes || null
      })
      .subscribe({
        next: (reservation) => {
          this.saving.set(false);
          this.toast.success(
            `Réservation ${reservation.reference} enregistrée — ${money(reservation.amount)}. En attente de confirmation.`
          );
          this.closeBooking();
          this.loadMine();
          this.parkingService.publicList().subscribe({ next: (parkings) => this.parkings.set(parkings) });
        },
        error: (error: Error) => {
          this.saving.set(false);
          this.formError.set(errorMessage(error));
        }
      });
  }

  label(value: string): string {
    return statusLabel(value);
  }

  date(value: string): string {
    return dateTimeLabel(value);
  }

  shortDate(value: string): string {
    return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  private apiDate(value: string): string {
    return value.length === 16 ? `${value}:00` : value;
  }
}
