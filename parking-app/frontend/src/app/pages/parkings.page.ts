import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { errorMessage, money, percent, statusClass, statusLabel } from '../core/api';
import { PageResponse, Parking } from '../core/models';
import { ParkingService } from '../core/services/parking.service';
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
  selector: 'app-parkings',
  imports: [
    ReactiveFormsModule,
    RouterLink,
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
        <h1 class="page-title">Gestion des parkings</h1>
        <p class="page-subtitle">Créez, configurez et suivez l'occupation de vos parkings.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" (click)="openCreate()">
          <app-icon name="plus" [size]="17" /> Nouveau parking
        </button>
      </div>
    </div>

    <div class="toolbar">
      <div class="search-field">
        <span class="search-icon"><app-icon name="search" [size]="17" /></span>
        <input
          class="input"
          type="search"
          placeholder="Rechercher par nom, adresse ou ville…"
          [value]="search()"
          (input)="onSearch($any($event.target).value)"
        />
      </div>
      <select class="select" [value]="status()" (change)="onStatus($any($event.target).value)">
        <option value="">Tous les statuts</option>
        <option value="ACTIF">Actifs</option>
        <option value="INACTIF">Inactifs</option>
      </select>
      <div class="toolbar-spacer"></div>
      <span class="chip"><app-icon name="parking" [size]="13" /> {{ pageData()?.totalElements ?? 0 }} parking(s)</span>
    </div>

    @if (loading()) {
      <div class="grid grid-3">
        @for (item of [1, 2, 3]; track item) {
          <div class="card"><div class="skeleton skeleton-card"></div></div>
        }
      </div>
    } @else if (parkings().length === 0) {
      <div class="card">
        <app-empty-state icon="parking" title="Aucun parking trouvé" text="Ajustez vos filtres ou créez votre premier parking.">
          <button type="button" class="btn btn-primary btn-sm" (click)="openCreate()">
            <app-icon name="plus" [size]="15" /> Créer un parking
          </button>
        </app-empty-state>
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
                  <div class="parking-address">
                    <app-icon name="map-pin" [size]="13" /> {{ parking.address }}@if (parking.city) {, {{ parking.city }}}
                  </div>
                </div>
              </div>
              <span class="badge {{ badge(parking.status) }}">{{ label(parking.status) }}</span>
            </div>

            @if (parking.description) {
              <p class="muted small" style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden">
                {{ parking.description }}
              </p>
            }

            <div class="parking-metrics">
              <div class="metric"><div class="m-label">Places</div><div class="m-value">{{ parking.spotCount }}</div></div>
              <div class="metric"><div class="m-label">Libres</div><div class="m-value text-success">{{ parking.freeSpots }}</div></div>
              <div class="metric"><div class="m-label">Occupées</div><div class="m-value text-danger">{{ parking.occupiedSpots }}</div></div>
            </div>

            <div>
              <div class="flex-between tiny muted mb-1">
                <span>Taux d'occupation</span>
                <span class="bold" style="color: var(--primary)">{{ percent(parking.occupancyRate) }}</span>
              </div>
              <div class="progress"><span [style.width.%]="parking.occupancyRate"></span></div>
            </div>

            <div class="parking-tariffs">
              <span>Horaire : <strong>{{ parking.hourlyRate | ar }}</strong></span>
              @if (parking.dailyRate) {
                <span>Journalier : <strong>{{ parking.dailyRate | ar }}</strong></span>
              }
            </div>

            <div class="flex-between" style="border-top: 1px solid var(--border); padding-top: 12px">
              <div class="tiny muted">
                {{ parking.activeReservations }} réservation(s) active(s) · {{ parking.revenue | ar: true }}
              </div>
              <div class="flex" style="gap: 4px">
                <a [routerLink]="['/admin/spots']" [queryParams]="{ parkingId: parking.id }" class="btn btn-sm btn-ghost" title="Voir les places">
                  <app-icon name="grid" [size]="15" />
                </a>
                <button type="button" class="btn btn-sm btn-ghost" (click)="openEdit(parking)" title="Modifier">
                  <app-icon name="edit" [size]="15" />
                </button>
                <button type="button" class="btn btn-sm btn-danger" (click)="askDelete(parking)" title="Supprimer">
                  <app-icon name="trash" [size]="15" />
                </button>
              </div>
            </div>
          </article>
        }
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
      <app-modal [title]="editing() ? 'Modifier le parking' : 'Nouveau parking'"
        [subtitle]="editing() ? 'Mettez à jour les informations et les tarifs.' : 'Renseignez les informations du nouveau parking.'"
        size="lg" (closed)="closeForm()">
        <form [formGroup]="form" (ngSubmit)="submit()" id="parking-form">
          <div class="form-grid">
            <div class="field span-2">
              <label class="label" for="p-name">Nom du parking *</label>
              <input id="p-name" class="input" formControlName="name" placeholder="Parking Analakely" />
              @if (form.controls.name.touched && form.controls.name.invalid) {
                <span class="error-text">Le nom est obligatoire.</span>
              }
            </div>
            <div class="field span-2">
              <label class="label" for="p-address">Adresse *</label>
              <input id="p-address" class="input" formControlName="address" placeholder="Rue de l'Indépendance" />
              @if (form.controls.address.touched && form.controls.address.invalid) {
                <span class="error-text">L'adresse est obligatoire.</span>
              }
            </div>
            <div class="field">
              <label class="label" for="p-city">Ville</label>
              <input id="p-city" class="input" formControlName="city" placeholder="Antananarivo" />
            </div>
            <div class="field">
              <label class="label" for="p-capacity">Capacité déclarée *</label>
              <input id="p-capacity" type="number" min="1" class="input" formControlName="capacity" />
              @if (form.controls.capacity.touched && form.controls.capacity.invalid) {
                <span class="error-text">La capacité doit être au moins 1.</span>
              }
            </div>
            <div class="field">
              <label class="label" for="p-hourly">Tarif horaire (Ar) *</label>
              <input id="p-hourly" type="number" min="0" step="100" class="input" formControlName="hourlyRate" />
            </div>
            <div class="field">
              <label class="label" for="p-daily">Tarif journalier (Ar)</label>
              <input id="p-daily" type="number" min="0" step="500" class="input" formControlName="dailyRate" />
            </div>
            <div class="field">
              <label class="label" for="p-open">Ouverture</label>
              <input id="p-open" type="time" class="input" formControlName="openingTime" />
            </div>
            <div class="field">
              <label class="label" for="p-close">Fermeture</label>
              <input id="p-close" type="time" class="input" formControlName="closingTime" />
            </div>
            <div class="field">
              <label class="label" for="p-status">Statut</label>
              <select id="p-status" class="select" formControlName="status">
                <option value="ACTIF">Actif</option>
                <option value="INACTIF">Inactif</option>
              </select>
            </div>
            <div class="field">
              <label class="label" for="p-image">Image (URL, optionnel)</label>
              <input id="p-image" class="input" formControlName="imageUrl" placeholder="https://…" />
            </div>
            <div class="field span-2">
              <label class="label" for="p-description">Description</label>
              <textarea id="p-description" class="textarea" formControlName="description" placeholder="Services, accès, horaires particuliers…"></textarea>
            </div>
          </div>
          @if (formError()) {
            <div class="alert alert-danger mt-3"><app-icon name="alert" [size]="16" /><span>{{ formError() }}</span></div>
          }
        </form>
        <div footer class="flex" style="gap: 10px">
          <button type="button" class="btn btn-ghost" (click)="closeForm()">Annuler</button>
          <button type="submit" form="parking-form" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) { <span class="spinner light"></span> Enregistrement… }
            @else { {{ editing() ? 'Enregistrer' : 'Créer le parking' }} }
          </button>
        </div>
      </app-modal>
    }

    <app-confirm-dialog
      [open]="deleteTarget() !== null"
      title="Supprimer ce parking ?"
      [message]="'Le parking « ' + (deleteTarget()?.name ?? '') + ' », ses places et ses plans seront définitivement supprimés. Cette action est impossible si des réservations y sont rattachées.'"
      confirmLabel="Supprimer"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    />
  `
})
export class ParkingsPage implements OnInit {
  private readonly parkingService = inject(ParkingService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly parkings = signal<Parking[]>([]);
  readonly pageData = signal<PageResponse<Parking> | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly formOpen = signal(false);
  readonly formError = signal('');
  readonly editing = signal<Parking | null>(null);
  readonly deleteTarget = signal<Parking | null>(null);

  readonly search = signal('');
  readonly status = signal('');
  readonly page = signal(0);
  readonly pageSize = 9;

  private searchTimer: number | undefined;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    address: ['', [Validators.required, Validators.maxLength(200)]],
    city: [''],
    capacity: [20, [Validators.required, Validators.min(1)]],
    description: [''],
    hourlyRate: [1500, [Validators.required, Validators.min(0)]],
    dailyRate: [12000],
    openingTime: ['06:00'],
    closingTime: ['22:00'],
    status: ['ACTIF'],
    imageUrl: ['']
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.parkingService
      .page({
        search: this.search(),
        status: this.status(),
        page: this.page(),
        size: this.pageSize
      })
      .subscribe({
        next: (response) => {
          this.parkings.set(response.content);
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

  goToPage(page: number): void {
    this.page.set(page);
    this.load();
  }

  openCreate(): void {
    this.editing.set(null);
    this.formError.set('');
    this.form.reset({
      name: '',
      address: '',
      city: 'Antananarivo',
      capacity: 20,
      description: '',
      hourlyRate: 1500,
      dailyRate: 12000,
      openingTime: '06:00',
      closingTime: '22:00',
      status: 'ACTIF',
      imageUrl: ''
    });
    this.formOpen.set(true);
  }

  openEdit(parking: Parking): void {
    this.editing.set(parking);
    this.formError.set('');
    this.form.reset({
      name: parking.name,
      address: parking.address,
      city: parking.city ?? '',
      capacity: parking.capacity,
      description: parking.description ?? '',
      hourlyRate: parking.hourlyRate,
      dailyRate: parking.dailyRate ?? 0,
      openingTime: (parking.openingTime ?? '06:00').slice(0, 5),
      closingTime: (parking.closingTime ?? '22:00').slice(0, 5),
      status: parking.status,
      imageUrl: parking.imageUrl ?? ''
    });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editing.set(null);
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.formError.set('');
    const raw = this.form.getRawValue();
    const payload = {
      ...raw,
      city: raw.city || null,
      description: raw.description || null,
      dailyRate: raw.dailyRate ? raw.dailyRate : null,
      imageUrl: raw.imageUrl || null,
      status: raw.status as 'ACTIF' | 'INACTIF'
    };
    const current = this.editing();
    const request = current
      ? this.parkingService.update(current.id, payload)
      : this.parkingService.create(payload);

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(current ? 'Parking mis à jour.' : 'Parking créé avec succès.');
        this.closeForm();
        this.load();
      },
      error: (error: Error) => {
        this.saving.set(false);
        this.formError.set(errorMessage(error));
      }
    });
  }

  askDelete(parking: Parking): void {
    this.deleteTarget.set(parking);
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;
    this.parkingService.remove(target.id).subscribe({
      next: () => {
        this.toast.success('Parking supprimé.');
        this.deleteTarget.set(null);
        this.load();
      },
      error: (error: Error) => {
        this.toast.error(errorMessage(error));
        this.deleteTarget.set(null);
      }
    });
  }

  label(status: string): string {
    return statusLabel(status);
  }

  badge(status: string): string {
    return statusClass(status);
  }

  percent(value: number): string {
    return percent(value);
  }

  money(value: number): string {
    return money(value);
  }
}
