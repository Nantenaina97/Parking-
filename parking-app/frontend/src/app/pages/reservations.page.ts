import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';

import {
  dateTimeLabel,
  errorMessage,
  money,
  statusClass,
  statusLabel,
  toLocalInput
} from '../core/api';
import { Parking, PageResponse, Reservation, ReservationStatus, Spot } from '../core/models';
import { ParkingService } from '../core/services/parking.service';
import { ReservationService } from '../core/services/reservation.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';
import {
  ArPipe,
  ConfirmDialogComponent,
  EmptyStateComponent,
  ModalComponent,
  PaginationComponent
} from '../shared/ui';

@Component({
  selector: 'app-reservations',
  imports: [
    ReactiveFormsModule,
    IconComponent,
    ArPipe,
    PaginationComponent,
    ModalComponent,
    ConfirmDialogComponent,
    EmptyStateComponent
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Réservations</h1>
        <p class="page-subtitle">Créez, confirmez et suivez le cycle complet de chaque réservation.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" (click)="openCreate()">
          <app-icon name="plus" [size]="17" /> Nouvelle réservation
        </button>
      </div>
    </div>

    <div class="toolbar">
      <div class="search-field">
        <span class="search-icon"><app-icon name="search" [size]="17" /></span>
        <input class="input" type="search" placeholder="Référence, plaque ou email…" [value]="search()" (input)="onSearch($any($event.target).value)" />
      </div>
      <select class="select" [value]="status()" (change)="onStatus($any($event.target).value)">
        <option value="">Tous les statuts</option>
        <option value="EN_ATTENTE">En attente</option>
        <option value="CONFIRMEE">Confirmées</option>
        <option value="EN_COURS">En cours</option>
        <option value="TERMINEE">Terminées</option>
        <option value="ANNULEE">Annulées</option>
      </select>
      <select class="select" [value]="parkingFilter()" (change)="onParking($any($event.target).value)">
        <option value="">Tous les parkings</option>
        @for (parking of parkings(); track parking.id) {
          <option [value]="parking.id">{{ parking.name }}</option>
        }
      </select>
      <div class="toolbar-spacer"></div>
      <button type="button" class="btn btn-ghost btn-sm" (click)="load()"><app-icon name="refresh" [size]="15" /> Actualiser</button>
    </div>

    @if (loading()) {
      <div class="card">
        @for (item of [1, 2, 3, 4, 5]; track item) {
          <div class="skeleton skeleton-row"></div>
        }
      </div>
    } @else if (reservations().length === 0) {
      <div class="card">
        <app-empty-state icon="calendar" title="Aucune réservation" text="Aucune réservation ne correspond à vos critères.">
          <button type="button" class="btn btn-primary btn-sm" (click)="openCreate()">
            <app-icon name="plus" [size]="15" /> Créer une réservation
          </button>
        </app-empty-state>
      </div>
    } @else {
      <div class="card" style="padding: 0; overflow: hidden">
        <div class="table-wrap" style="border: none">
          <table class="table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Client</th>
                <th>Parking / Place</th>
                <th>Période</th>
                <th>Montant</th>
                <th>Paiement</th>
                <th>Statut</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (reservation of reservations(); track reservation.id) {
                <tr>
                  <td class="cell-strong nowrap">{{ reservation.reference }}</td>
                  <td>
                    <div>{{ reservation.userName }}</div>
                    <div class="cell-sub">{{ reservation.plateNumber }} · {{ reservation.userEmail }}</div>
                  </td>
                  <td>
                    <div>{{ reservation.parkingName }}</div>
                    <div class="cell-sub">Place {{ reservation.spotCode }}</div>
                  </td>
                  <td class="nowrap">
                    <div>{{ dateTime(reservation.startTime) }}</div>
                    <div class="cell-sub">{{ dateTime(reservation.endTime) }}</div>
                  </td>
                  <td class="cell-strong nowrap">{{ reservation.amount | ar }}</td>
                  <td>
                    @if (reservation.paymentStatus) {
                      <span class="badge {{ badge(reservation.paymentStatus) }}">{{ label(reservation.paymentStatus) }}</span>
                    } @else {
                      <span class="muted small">—</span>
                    }
                  </td>
                  <td><span class="badge {{ badge(reservation.status) }}">{{ label(reservation.status) }}</span></td>
                  <td>
                    <div class="actions">
                      @if (reservation.status === 'EN_ATTENTE') {
                        <button type="button" class="btn btn-sm btn-success" title="Confirmer" (click)="confirm(reservation)">
                          <app-icon name="check" [size]="14" />
                        </button>
                      }
                      @if (reservation.status === 'EN_ATTENTE' || reservation.status === 'CONFIRMEE') {
                        <button type="button" class="btn btn-sm btn-success" title="Enregistrer l'entrée" (click)="checkIn(reservation)">
                          <app-icon name="arrow-right" [size]="14" />
                        </button>
                        <button type="button" class="btn btn-sm btn-ghost" title="Modifier" (click)="openEdit(reservation)">
                          <app-icon name="edit" [size]="14" />
                        </button>
                      }
                      @if (reservation.status === 'EN_COURS') {
                        <button type="button" class="btn btn-sm btn-primary" title="Enregistrer la sortie" (click)="checkOut(reservation)">
                          <app-icon name="check-circle" [size]="14" />
                        </button>
                      }
                      <button type="button" class="btn btn-sm btn-ghost" title="Télécharger la facture" (click)="downloadInvoice(reservation)">
                        <app-icon name="download" [size]="14" />
                      </button>
                      @if (reservation.status !== 'TERMINEE' && reservation.status !== 'ANNULEE' && reservation.status !== 'EN_COURS') {
                        <button type="button" class="btn btn-sm btn-danger" title="Annuler" (click)="cancelTarget.set(reservation)">
                          <app-icon name="x" [size]="14" />
                        </button>
                      }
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

    @if (formOpen()) {
      <app-modal [title]="editing() ? 'Modifier la réservation' : 'Nouvelle réservation'"
        subtitle="Choisissez un créneau, vérifiez la disponibilité puis confirmez." size="lg" (closed)="closeForm()">
        <form [formGroup]="form" (ngSubmit)="submit()" id="reservation-form">
          <div class="alert alert-info mb-3">
            <app-icon name="info" [size]="16" />
            <span>Le montant est calculé à l'heure commencée, plafonné par le tarif journalier du parking.</span>
          </div>

          <div class="form-grid">
            <div class="field span-2">
              <label class="label" for="r-parking">Parking *</label>
              <select id="r-parking" class="select" formControlName="parkingId" (change)="onFormParkingChange()">
                <option value="">Sélectionner un parking</option>
                @for (parking of parkings(); track parking.id) {
                  <option [value]="parking.id">{{ parking.name }} — {{ parking.hourlyRate | ar }}/h</option>
                }
              </select>
            </div>
            <div class="field">
              <label class="label" for="r-start">Arrivée *</label>
              <input id="r-start" type="datetime-local" class="input" formControlName="startTime" (change)="refreshAvailability()" />
            </div>
            <div class="field">
              <label class="label" for="r-end">Départ *</label>
              <input id="r-end" type="datetime-local" class="input" formControlName="endTime" (change)="refreshAvailability()" />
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
                <button type="button" class="btn btn-soft" (click)="refreshAvailability()" [disabled]="loadingAvailability()">
                  @if (loadingAvailability()) { <span class="spinner"></span> } @else { <app-icon name="refresh" [size]="16" /> }
                  Vérifier
                </button>
              </div>
              @if (availabilityMessage()) {
                <span class="tiny" [class.text-danger]="availableSpots().length === 0" [class.text-success]="availableSpots().length > 0">
                  {{ availabilityMessage() }}
                </span>
              }
            </div>
            <div class="field">
              <label class="label" for="r-plate">Plaque d'immatriculation *</label>
              <input id="r-plate" class="input" formControlName="plateNumber" placeholder="1234 TAA" style="text-transform: uppercase" />
              @if (form.controls.plateNumber.touched && form.controls.plateNumber.invalid) {
                <span class="error-text">La plaque est obligatoire.</span>
              }
            </div>
            <div class="field">
              <label class="label">Estimation</label>
              <div class="input flex" style="background: #f8fafc; font-weight: 700; color: var(--primary)">
                {{ estimate() | ar }}
              </div>
            </div>
            <div class="field span-2">
              <label class="label" for="r-notes">Notes</label>
              <textarea id="r-notes" class="textarea" formControlName="notes" placeholder="Informations complémentaires…"></textarea>
            </div>
          </div>

          @if (formError()) {
            <div class="alert alert-danger mt-3"><app-icon name="alert" [size]="16" /><span>{{ formError() }}</span></div>
          }
        </form>
        <div footer class="flex" style="gap: 10px">
          <button type="button" class="btn btn-ghost" (click)="closeForm()">Annuler</button>
          <button type="submit" form="reservation-form" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) { <span class="spinner light"></span> Enregistrement… }
            @else { {{ editing() ? 'Enregistrer les modifications' : 'Créer la réservation' }} }
          </button>
        </div>
      </app-modal>
    }

    <app-confirm-dialog
      [open]="cancelTarget() !== null"
      title="Annuler cette réservation ?"
      [message]="'La réservation ' + (cancelTarget()?.reference ?? '') + ' sera annulée et la place libérée. Cette action est définitive.'"
      confirmLabel="Annuler la réservation"
      cancelLabel="Retour"
      (confirmed)="confirmCancel()"
      (cancelled)="cancelTarget.set(null)"
    />
  `
})
export class ReservationsPage implements OnInit, OnDestroy {
  private readonly reservationService = inject(ReservationService);
  private readonly parkingService = inject(ParkingService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly reservations = signal<Reservation[]>([]);
  readonly pageData = signal<PageResponse<Reservation> | null>(null);
  readonly parkings = signal<Parking[]>([]);
  readonly availableSpots = signal<Spot[]>([]);
  readonly loading = signal(true);
  readonly loadingAvailability = signal(false);
  readonly availabilityMessage = signal('');
  readonly saving = signal(false);
  readonly formOpen = signal(false);
  readonly formError = signal('');
  readonly editing = signal<Reservation | null>(null);
  readonly cancelTarget = signal<Reservation | null>(null);
  readonly estimate = signal(0);

  readonly search = signal('');
  readonly status = signal('');
  readonly parkingFilter = signal('');
  readonly page = signal(0);
  readonly pageSize = 10;

  private searchTimer: number | undefined;
  private formSub: Subscription | undefined;

  readonly form = this.fb.nonNullable.group({
    parkingId: ['', Validators.required],
    spotId: ['', Validators.required],
    plateNumber: ['', [Validators.required, Validators.maxLength(20)]],
    startTime: ['', Validators.required],
    endTime: ['', Validators.required],
    notes: ['']
  });

  ngOnInit(): void {
    this.parkingService.all().subscribe({ next: (parkings) => this.parkings.set(parkings) });
    this.formSub = this.form.valueChanges.subscribe(() => this.recomputeEstimate());

    const params = this.route.snapshot.queryParamMap;
    const search = params.get('search');
    const parkingId = params.get('parkingId');
    const spotId = params.get('spotId');
    if (search) {
      this.search.set(search);
    }
    if (parkingId) {
      this.parkingFilter.set(parkingId);
    }
    this.load();

    if (parkingId) {
      this.openCreate();
      this.form.patchValue({ parkingId });
      if (spotId) {
        this.refreshAvailability(Number(spotId));
      } else {
        this.refreshAvailability();
      }
    }
  }

  ngOnDestroy(): void {
    this.formSub?.unsubscribe();
    window.clearTimeout(this.searchTimer);
  }

  load(): void {
    this.loading.set(true);
    this.reservationService
      .page({
        search: this.search(),
        status: this.status(),
        parkingId: this.parkingFilter() ? Number(this.parkingFilter()) : null,
        page: this.page(),
        size: this.pageSize
      })
      .subscribe({
        next: (response) => {
          this.reservations.set(response.content);
          this.pageData.set(response);
          this.loading.set(false);
        },
        error: (error: Error) => {
          this.loading.set(false);
          this.toast.error(errorMessage(error));
        }
      });
  }

  onSearch(value: string): void {
    this.search.set(value);
    window.clearTimeout(this.searchTimer);
    this.searchTimer = window.setTimeout(() => {
      this.page.set(0);
      this.load();
    }, 320);
  }

  onStatus(value: string): void {
    this.status.set(value);
    this.page.set(0);
    this.load();
  }

  onParking(value: string): void {
    this.parkingFilter.set(value);
    this.page.set(0);
    this.load();
  }

  goToPage(page: number): void {
    this.page.set(page);
    this.load();
  }

  openCreate(): void {
    this.editing.set(null);
    this.formError.set('');
    this.availableSpots.set([]);
    this.availabilityMessage.set('');
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + 3 * 3600 * 1000);
    this.form.reset({
      parkingId: this.parkingFilter() || '',
      spotId: '',
      plateNumber: '',
      startTime: toLocalInput(start),
      endTime: toLocalInput(end),
      notes: ''
    });
    this.formOpen.set(true);
    this.recomputeEstimate();
    if (this.form.controls.parkingId.value) {
      this.refreshAvailability();
    }
  }

  openEdit(reservation: Reservation): void {
    this.editing.set(reservation);
    this.formError.set('');
    this.availableSpots.set([]);
    this.form.reset({
      parkingId: String(reservation.parkingId),
      spotId: String(reservation.spotId),
      plateNumber: reservation.plateNumber,
      startTime: toLocalInput(new Date(reservation.startTime)),
      endTime: toLocalInput(new Date(reservation.endTime)),
      notes: reservation.notes ?? ''
    });
    this.availableSpots.set([
      {
        id: reservation.spotId,
        code: reservation.spotCode,
        parkingId: reservation.parkingId,
        parkingName: reservation.parkingName,
        planId: null,
        planName: null,
        zone: null,
        rowIndex: 0,
        columnIndex: 0,
        type: 'STANDARD',
        status: 'LIBRE',
        hourlyRate: null,
        active: true
      }
    ]);
    this.formOpen.set(true);
    this.recomputeEstimate();
    this.refreshAvailability(reservation.spotId);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editing.set(null);
    this.formError.set('');
  }

  onFormParkingChange(): void {
    this.form.patchValue({ spotId: '' });
    this.availableSpots.set([]);
    this.availabilityMessage.set('');
    this.recomputeEstimate();
    this.refreshAvailability();
  }

  refreshAvailability(keepSpotId?: number): void {
    const parkingId = Number(this.form.controls.parkingId.value);
    const start = this.form.controls.startTime.value;
    const end = this.form.controls.endTime.value;
    if (!parkingId || !start || !end) {
      this.availabilityMessage.set('Sélectionnez un parking et un créneau pour vérifier les disponibilités.');
      return;
    }
    if (new Date(end) <= new Date(start)) {
      this.availabilityMessage.set('La date de départ doit être postérieure à l’arrivée.');
      this.availableSpots.set([]);
      return;
    }
    this.loadingAvailability.set(true);
    this.availabilityMessage.set('');
    this.reservationService.availability(parkingId, this.apiDate(start), this.apiDate(end)).subscribe({
      next: (spots) => {
        const current = this.editing();
        if (current && !spots.some((spot) => spot.id === current.spotId)) {
          spots = [
            {
              id: current.spotId,
              code: current.spotCode,
              parkingId: current.parkingId,
              parkingName: current.parkingName,
              planId: null,
              planName: null,
              zone: null,
              rowIndex: 0,
              columnIndex: 0,
              type: 'STANDARD',
              status: 'LIBRE',
              hourlyRate: null,
              active: true
            },
            ...spots
          ];
        }
        this.availableSpots.set(spots);
        this.loadingAvailability.set(false);
        this.availabilityMessage.set(
          spots.length === 0
            ? 'Aucune place libre sur ce créneau. Modifiez les dates.'
            : `${spots.length} place(s) disponible(s) sur ce créneau.`
        );
        const target = keepSpotId ?? Number(this.form.controls.spotId.value);
        if (target && spots.some((spot) => spot.id === target)) {
          this.form.patchValue({ spotId: String(target) }, { emitEvent: false });
        } else if (spots.length > 0 && !this.form.controls.spotId.value) {
          this.form.patchValue({ spotId: String(spots[0].id) }, { emitEvent: false });
        }
        this.recomputeEstimate();
      },
      error: (error: Error) => {
        this.loadingAvailability.set(false);
        this.availableSpots.set([]);
        this.availabilityMessage.set(errorMessage(error));
      }
    });
  }

  recomputeEstimate(): void {
    const parkingId = Number(this.form.controls.parkingId.value);
    const start = this.form.controls.startTime.value;
    const end = this.form.controls.endTime.value;
    const parking = this.parkings().find((item) => item.id === parkingId);
    if (!parking || !start || !end) {
      this.estimate.set(0);
      return;
    }
    const minutes = (new Date(end).getTime() - new Date(start).getTime()) / 60000;
    if (minutes <= 0) {
      this.estimate.set(0);
      return;
    }
    const hours = Math.ceil(minutes / 60);
    const spotId = Number(this.form.controls.spotId.value);
    const spot = this.availableSpots().find((item) => item.id === spotId);
    const rate = spot?.hourlyRate ?? parking.hourlyRate;
    let total = rate * hours;
    if (parking.dailyRate) {
      const days = Math.max(1, Math.ceil(minutes / 1440));
      total = Math.min(total, parking.dailyRate * days);
    }
    this.estimate.set(Math.round(total));
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      if (!this.availableSpots().length) {
        this.formError.set('Vérifiez d’abord la disponibilité des places sur ce créneau.');
      }
      return;
    }
    const raw = this.form.getRawValue();
    if (new Date(raw.endTime) <= new Date(raw.startTime)) {
      this.formError.set('La date de départ doit être postérieure à l’arrivée.');
      return;
    }
    this.saving.set(true);
    this.formError.set('');
    const payload = {
      parkingId: Number(raw.parkingId),
      spotId: Number(raw.spotId),
      plateNumber: raw.plateNumber.trim().toUpperCase(),
      startTime: this.apiDate(raw.startTime),
      endTime: this.apiDate(raw.endTime),
      notes: raw.notes || null
    };
    const current = this.editing();
    const request = current
      ? this.reservationService.update(current.id, payload)
      : this.reservationService.create(payload);
    request.subscribe({
      next: (reservation) => {
        this.saving.set(false);
        this.toast.success(
          current
            ? `Réservation ${reservation.reference} mise à jour.`
            : `Réservation ${reservation.reference} créée pour ${money(reservation.amount)}.`
        );
        this.closeForm();
        this.load();
      },
      error: (error: Error) => {
        this.saving.set(false);
        this.formError.set(errorMessage(error));
      }
    });
  }

  confirm(reservation: Reservation): void {
    this.reservationService.confirm(reservation.id).subscribe({
      next: () => {
        this.toast.success(`Réservation ${reservation.reference} confirmée.`);
        this.load();
      },
      error: (error: Error) => this.toast.error(errorMessage(error))
    });
  }

  checkIn(reservation: Reservation): void {
    this.reservationService.checkIn(reservation.id).subscribe({
      next: () => {
        this.toast.success(`Entrée enregistrée pour ${reservation.plateNumber}.`);
        this.load();
      },
      error: (error: Error) => this.toast.error(errorMessage(error))
    });
  }

  checkOut(reservation: Reservation): void {
    this.reservationService.checkOut(reservation.id).subscribe({
      next: (updated) => {
        this.toast.success(`Sortie enregistrée — montant dû : ${money(updated.amount)}.`);
        this.load();
      },
      error: (error: Error) => this.toast.error(errorMessage(error))
    });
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

  private apiDate(value: string): string {
    return value.length === 16 ? `${value}:00` : value;
  }
}
