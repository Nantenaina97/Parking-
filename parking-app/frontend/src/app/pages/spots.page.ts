import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { errorMessage, money, statusClass, statusLabel, STATUS_LABELS } from '../core/api';
import { ParkingOption, Plan, Spot, SpotType } from '../core/models';
import { ParkingService } from '../core/services/parking.service';
import { PlanService } from '../core/services/plan.service';
import { SpotService } from '../core/services/spot.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';
import { ArPipe, ConfirmDialogComponent, EmptyStateComponent, ModalComponent } from '../shared/ui';

@Component({
  selector: 'app-spots',
  imports: [
    ReactiveFormsModule,
    IconComponent,
    ArPipe,
    ModalComponent,
    ConfirmDialogComponent,
    EmptyStateComponent
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Gestion des places</h1>
        <p class="page-subtitle">Visualisez la disposition réelle et l'état de chaque place en temps réel.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-ghost" (click)="openBulk()" [disabled]="!selectedParkingId()">
          <app-icon name="layers" [size]="17" /> Générer des places
        </button>
        <button type="button" class="btn btn-primary" (click)="openCreate()" [disabled]="!selectedParkingId()">
          <app-icon name="plus" [size]="17" /> Nouvelle place
        </button>
      </div>
    </div>

    <div class="toolbar">
      <select class="select" [value]="selectedParkingId()" (change)="onParkingChange($any($event.target).value)">
        <option value="">Sélectionner un parking</option>
        @for (parking of parkings(); track parking.id) {
          <option [value]="parking.id">{{ parking.name }}</option>
        }
      </select>
      <select class="select" [value]="statusFilter()" (change)="statusFilter.set($any($event.target).value)">
        <option value="">Tous les statuts</option>
        <option value="LIBRE">Libres</option>
        <option value="OCCUPEE">Occupées</option>
        <option value="RESERVEE">Réservées</option>
      </select>
      <select class="select" [value]="typeFilter()" (change)="typeFilter.set($any($event.target).value)">
        <option value="">Tous les types</option>
        <option value="STANDARD">Standard</option>
        <option value="VIP">VIP</option>
        <option value="HANDICAP">Handicap</option>
        <option value="ELECTRIQUE">Électrique</option>
        <option value="MOTO">Moto</option>
      </select>
      <div class="search-field">
        <span class="search-icon"><app-icon name="search" [size]="17" /></span>
        <input class="input" type="search" placeholder="Numéro de place…" [value]="search()" (input)="search.set($any($event.target).value)" />
      </div>
    </div>

    @if (!selectedParkingId()) {
      <div class="card">
        <app-empty-state icon="grid" title="Choisissez un parking" text="Sélectionnez un parking pour afficher la grille de ses places." />
      </div>
    } @else if (loading()) {
      <div class="card"><div class="loading-block"><span class="spinner"></span> Chargement des places…</div></div>
    } @else {
      <div class="dash-grid">
        <section class="card" style="padding: 0; overflow: hidden">
          <div class="card-header" style="padding: 20px 22px 0">
            <div>
              <div class="card-title">{{ parkingName() }}</div>
              <div class="card-subtitle">{{ filtered().length }} place(s) affichée(s) sur {{ spots().length }}</div>
            </div>
            <div class="legend">
              <span><i class="l-libre"></i> Libre</span>
              <span><i class="l-occupee"></i> Occupée</span>
              <span><i class="l-reservee"></i> Réservée</span>
            </div>
          </div>

          @if (filtered().length === 0) {
            <app-empty-state icon="grid" title="Aucune place" text="Aucune place ne correspond aux filtres, ou ce parking n'a pas encore de place.">
              <button type="button" class="btn btn-primary btn-sm" (click)="openBulk()">
                <app-icon name="layers" [size]="15" /> Générer des places
              </button>
            </app-empty-state>
          } @else {
            <div style="padding: 18px 22px 22px">
              <div class="spot-grid" [style.grid-template-columns]="'repeat(' + columns() + ', minmax(42px, 1fr))'">
                @for (spot of filtered(); track spot.id) {
                  <button
                    type="button"
                    class="spot {{ spot.status.toLowerCase() }}"
                    [class.vip]="spot.type === 'VIP'"
                    [class.selected]="selected()?.id === spot.id"
                    [title]="spot.code + ' — ' + label(spot.status)"
                    (click)="select(spot)"
                  >
                    {{ spot.code }}
                  </button>
                }
              </div>
            </div>
          }
        </section>

        <section class="card">
          @if (selected(); as spot) {
            <div class="card-header">
              <div>
                <div class="card-title">Place {{ spot.code }}</div>
                <div class="card-subtitle">{{ spot.zone || 'Zone non définie' }} · Rangée {{ spot.rowIndex + 1 }}, colonne {{ spot.columnIndex + 1 }}</div>
              </div>
              <span class="badge {{ badge(spot.status) }}">{{ label(spot.status) }}</span>
            </div>

            <div class="kv">
              <div class="kv-row"><span class="kv-label">Type</span><span class="kv-value">{{ label(spot.type) }}</span></div>
              <div class="kv-row"><span class="kv-label">Parking</span><span class="kv-value">{{ spot.parkingName }}</span></div>
              <div class="kv-row"><span class="kv-label">Plan</span><span class="kv-value">{{ spot.planName || '—' }}</span></div>
              <div class="kv-row">
                <span class="kv-label">Tarif horaire</span>
                <span class="kv-value">{{ spot.hourlyRate ? (spot.hourlyRate | ar) : 'Tarif du parking' }}</span>
              </div>
              <div class="kv-row"><span class="kv-label">État</span><span class="kv-value">{{ spot.active ? 'En service' : 'Hors service' }}</span></div>
            </div>

            <div class="col mt-4" style="gap: 8px">
              @if (spot.status === 'LIBRE') {
                <button type="button" class="btn btn-primary btn-block" (click)="reserve(spot)">
                  <app-icon name="calendar" [size]="16" /> Réserver cette place
                </button>
              }
              <button type="button" class="btn btn-ghost btn-block" (click)="openEdit(spot)">
                <app-icon name="edit" [size]="16" /> Modifier la place
              </button>
              <button type="button" class="btn btn-danger btn-block" (click)="deleteTarget.set(spot)">
                <app-icon name="trash" [size]="16" /> Supprimer la place
              </button>
            </div>
          } @else {
            <div class="card-header">
              <div>
                <div class="card-title">Détail d'une place</div>
                <div class="card-subtitle">Cliquez sur une place pour afficher ses informations.</div>
              </div>
            </div>
            <app-empty-state icon="grid" title="Aucune place sélectionnée" text="La grille est interactive : sélectionnez une place pour la modifier ou la réserver." />
          }

          <div class="mt-4" style="border-top: 1px solid var(--border); padding-top: 14px">
            <div class="flex-between small mb-2"><span class="muted">Libres</span><strong class="text-success">{{ counts().free }}</strong></div>
            <div class="flex-between small mb-2"><span class="muted">Occupées</span><strong class="text-danger">{{ counts().occupied }}</strong></div>
            <div class="flex-between small"><span class="muted">Réservées</span><strong style="color: #b45309">{{ counts().reserved }}</strong></div>
          </div>
        </section>
      </div>
    }

    @if (formOpen()) {
      <app-modal [title]="editing() ? 'Modifier la place' : 'Nouvelle place'" subtitle="Chaque place possède un numéro unique dans son parking." (closed)="closeForm()">
        <form [formGroup]="form" (ngSubmit)="submit()" id="spot-form">
          <div class="form-grid">
            <div class="field">
              <label class="label" for="s-code">Numéro de place *</label>
              <input id="s-code" class="input" formControlName="code" placeholder="A-01" />
              @if (form.controls.code.touched && form.controls.code.invalid) {
                <span class="error-text">Le numéro est obligatoire.</span>
              }
            </div>
            <div class="field">
              <label class="label" for="s-zone">Zone</label>
              <input id="s-zone" class="input" formControlName="zone" placeholder="Zone A" />
            </div>
            <div class="field">
              <label class="label" for="s-row">Rangée *</label>
              <input id="s-row" type="number" min="0" class="input" formControlName="rowIndex" />
            </div>
            <div class="field">
              <label class="label" for="s-col">Colonne *</label>
              <input id="s-col" type="number" min="0" class="input" formControlName="columnIndex" />
            </div>
            <div class="field">
              <label class="label" for="s-type">Type</label>
              <select id="s-type" class="select" formControlName="type">
                <option value="STANDARD">Standard</option>
                <option value="VIP">VIP</option>
                <option value="HANDICAP">Handicap</option>
                <option value="ELECTRIQUE">Électrique</option>
                <option value="MOTO">Moto</option>
              </select>
            </div>
            <div class="field">
              <label class="label" for="s-plan">Plan</label>
              <select id="s-plan" class="select" formControlName="planId">
                <option value="">Aucun plan</option>
                @for (plan of plans(); track plan.id) {
                  <option [value]="plan.id">{{ plan.name }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label class="label" for="s-rate">Tarif horaire spécifique (Ar)</label>
              <input id="s-rate" type="number" min="0" class="input" formControlName="hourlyRate" placeholder="Tarif du parking" />
            </div>
            <div class="field">
              <label class="label" for="s-active">Disponibilité</label>
              <select id="s-active" class="select" formControlName="active">
                <option [value]="true">En service</option>
                <option [value]="false">Hors service</option>
              </select>
            </div>
          </div>
          @if (formError()) {
            <div class="alert alert-danger mt-3"><app-icon name="alert" [size]="16" /><span>{{ formError() }}</span></div>
          }
        </form>
        <div footer class="flex" style="gap: 10px">
          <button type="button" class="btn btn-ghost" (click)="closeForm()">Annuler</button>
          <button type="submit" form="spot-form" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) { <span class="spinner light"></span> Enregistrement… }
            @else { {{ editing() ? 'Enregistrer' : 'Créer la place' }} }
          </button>
        </div>
      </app-modal>
    }

    @if (bulkOpen()) {
      <app-modal title="Générer des places en série" subtitle="Créez une grille complète de places pour ce parking." (closed)="bulkOpen.set(false)">
        <form [formGroup]="bulkForm" (ngSubmit)="submitBulk()" id="bulk-form">
          <div class="form-grid">
            <div class="field">
              <label class="label" for="b-rows">Rangées *</label>
              <input id="b-rows" type="number" min="1" max="50" class="input" formControlName="rows" />
            </div>
            <div class="field">
              <label class="label" for="b-cols">Colonnes *</label>
              <input id="b-cols" type="number" min="1" max="50" class="input" formControlName="columns" />
            </div>
            <div class="field">
              <label class="label" for="b-prefix">Préfixe *</label>
              <input id="b-prefix" class="input" formControlName="prefix" placeholder="A" />
            </div>
            <div class="field">
              <label class="label" for="b-zone">Zone</label>
              <input id="b-zone" class="input" formControlName="zone" placeholder="Zone A" />
            </div>
            <div class="field">
              <label class="label" for="b-type">Type</label>
              <select id="b-type" class="select" formControlName="type">
                <option value="STANDARD">Standard</option>
                <option value="VIP">VIP</option>
                <option value="HANDICAP">Handicap</option>
                <option value="ELECTRIQUE">Électrique</option>
                <option value="MOTO">Moto</option>
              </select>
            </div>
            <div class="field">
              <label class="label" for="b-plan">Plan</label>
              <select id="b-plan" class="select" formControlName="planId">
                <option value="">Aucun plan</option>
                @for (plan of plans(); track plan.id) {
                  <option [value]="plan.id">{{ plan.name }}</option>
                }
              </select>
            </div>
          </div>
          <div class="alert alert-info mt-3">
            <app-icon name="info" [size]="16" />
            <span>{{ bulkForm.controls.rows.value * bulkForm.controls.columns.value }} place(s) seront créées, numérotées {{ bulkForm.controls.prefix.value }}-01 à {{ bulkForm.controls.prefix.value }}-{{ (bulkForm.controls.rows.value * bulkForm.controls.columns.value).toString().padStart(2, '0') }}. Les numéros existants sont ignorés.</span>
          </div>
          @if (formError()) {
            <div class="alert alert-danger mt-3"><app-icon name="alert" [size]="16" /><span>{{ formError() }}</span></div>
          }
        </form>
        <div footer class="flex" style="gap: 10px">
          <button type="button" class="btn btn-ghost" (click)="bulkOpen.set(false)">Annuler</button>
          <button type="submit" form="bulk-form" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) { <span class="spinner light"></span> Génération… } @else { Générer les places }
          </button>
        </div>
      </app-modal>
    }

    <app-confirm-dialog
      [open]="deleteTarget() !== null"
      title="Supprimer cette place ?"
      [message]="'La place ' + (deleteTarget()?.code ?? '') + ' sera définitivement supprimée. Impossible si des réservations actives y sont liées.'"
      confirmLabel="Supprimer"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    />
  `
})
export class SpotsPage implements OnInit {
  private readonly spotService = inject(SpotService);
  private readonly parkingService = inject(ParkingService);
  private readonly planService = inject(PlanService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly spots = signal<Spot[]>([]);
  readonly parkings = signal<ParkingOption[]>([]);
  readonly plans = signal<Plan[]>([]);
  readonly selectedParkingId = signal<string>('');
  readonly statusFilter = signal('');
  readonly typeFilter = signal('');
  readonly search = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly selected = signal<Spot | null>(null);
  readonly formOpen = signal(false);
  readonly bulkOpen = signal(false);
  readonly formError = signal('');
  readonly editing = signal<Spot | null>(null);
  readonly deleteTarget = signal<Spot | null>(null);

  readonly filtered = computed(() => {
    const status = this.statusFilter();
    const type = this.typeFilter();
    const term = this.search().trim().toLowerCase();
    return this.spots().filter(
      (spot) =>
        (!status || spot.status === status) &&
        (!type || spot.type === type) &&
        (!term || spot.code.toLowerCase().includes(term))
    );
  });

  readonly columns = computed(() => {
    const data = this.filtered();
    const max = Math.max(...data.map((spot) => spot.columnIndex), 0);
    return Math.min(Math.max(max + 1, 3), 12);
  });

  readonly counts = computed(() => {
    const data = this.spots();
    return {
      free: data.filter((spot) => spot.status === 'LIBRE').length,
      occupied: data.filter((spot) => spot.status === 'OCCUPEE').length,
      reserved: data.filter((spot) => spot.status === 'RESERVEE').length
    };
  });

  readonly parkingName = computed(
    () => this.parkings().find((parking) => String(parking.id) === this.selectedParkingId())?.name ?? 'Parking'
  );

  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(20)]],
    zone: ['Zone A'],
    rowIndex: [0, [Validators.required, Validators.min(0)]],
    columnIndex: [0, [Validators.required, Validators.min(0)]],
    type: ['STANDARD'],
    planId: [''],
    hourlyRate: [null as number | null],
    active: [true]
  });

  readonly bulkForm = this.fb.nonNullable.group({
    rows: [4, [Validators.required, Validators.min(1), Validators.max(50)]],
    columns: [6, [Validators.required, Validators.min(1), Validators.max(50)]],
    prefix: ['A', [Validators.required, Validators.maxLength(10)]],
    zone: ['Zone A'],
    type: ['STANDARD'],
    planId: ['']
  });

  ngOnInit(): void {
    this.parkingService.options().subscribe({
      next: (options) => {
        this.parkings.set(options);
        const parkingId = this.route.snapshot.queryParamMap.get('parkingId');
        if (parkingId) {
          this.selectedParkingId.set(parkingId);
          this.load();
        } else if (options.length > 0) {
          this.selectedParkingId.set(String(options[0].id));
          this.load();
        }
      }
    });
  }

  onParkingChange(value: string): void {
    this.selectedParkingId.set(value);
    this.selected.set(null);
    this.spots.set([]);
    if (value) {
      void this.router.navigate([], { queryParams: { parkingId: value }, replaceUrl: true });
      this.load();
    }
  }

  load(): void {
    const parkingId = Number(this.selectedParkingId());
    if (!parkingId) return;
    this.loading.set(true);
    this.spotService.grid(parkingId).subscribe({
      next: (spots) => {
        this.spots.set(spots);
        this.loading.set(false);
        this.loadPlans(parkingId);
      },
      error: (error: Error) => {
        this.loading.set(false);
        this.toast.error(errorMessage(error));
      }
    });
  }

  private loadPlans(parkingId: number): void {
    this.planService.list(parkingId).subscribe({ next: (plans) => this.plans.set(plans) });
  }

  select(spot: Spot): void {
    this.selected.set(spot);
  }

  reserve(spot: Spot): void {
    void this.router.navigate(['/admin/reservations'], {
      queryParams: { parkingId: spot.parkingId, spotId: spot.id }
    });
  }

  openCreate(): void {
    this.editing.set(null);
    this.formError.set('');
    const maxRow = Math.max(...this.spots().map((spot) => spot.rowIndex), -1) + 1;
    this.form.reset({
      code: '',
      zone: 'Zone A',
      rowIndex: maxRow,
      columnIndex: 0,
      type: 'STANDARD',
      planId: this.plans().length ? String(this.plans()[0].id) : '',
      hourlyRate: null,
      active: true
    });
    this.formOpen.set(true);
  }

  openEdit(spot: Spot): void {
    this.editing.set(spot);
    this.formError.set('');
    this.form.reset({
      code: spot.code,
      zone: spot.zone ?? '',
      rowIndex: spot.rowIndex,
      columnIndex: spot.columnIndex,
      type: spot.type,
      planId: spot.planId ? String(spot.planId) : '',
      hourlyRate: spot.hourlyRate ?? null,
      active: spot.active
    });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editing.set(null);
    this.formError.set('');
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
      code: raw.code,
      parkingId: Number(this.selectedParkingId()),
      planId: raw.planId ? Number(raw.planId) : null,
      zone: raw.zone || null,
      rowIndex: Number(raw.rowIndex),
      columnIndex: Number(raw.columnIndex),
      type: raw.type as SpotType,
      hourlyRate: raw.hourlyRate ? Number(raw.hourlyRate) : null,
      active: raw.active
    };
    const current = this.editing();
    const request = current
      ? this.spotService.update(current.id, payload)
      : this.spotService.create(payload);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(current ? 'Place mise à jour.' : 'Place créée.');
        this.closeForm();
        this.load();
      },
      error: (error: Error) => {
        this.saving.set(false);
        this.formError.set(errorMessage(error));
      }
    });
  }

  openBulk(): void {
    this.formError.set('');
    this.bulkForm.reset({
      rows: 4,
      columns: 6,
      prefix: 'A',
      zone: 'Zone A',
      type: 'STANDARD',
      planId: this.plans().length ? String(this.plans()[0].id) : ''
    });
    this.bulkOpen.set(true);
  }

  submitBulk(): void {
    if (this.bulkForm.invalid || this.saving()) {
      this.bulkForm.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.formError.set('');
    const raw = this.bulkForm.getRawValue();
    this.spotService
      .bulk({
        parkingId: Number(this.selectedParkingId()),
        rows: Number(raw.rows),
        columns: Number(raw.columns),
        prefix: raw.prefix,
        zone: raw.zone || null,
        type: raw.type,
        planId: raw.planId ? Number(raw.planId) : null
      })
      .subscribe({
        next: (spots) => {
          this.saving.set(false);
          this.toast.success(`${spots.length} place(s) générée(s).`);
          this.bulkOpen.set(false);
          this.load();
        },
        error: (error: Error) => {
          this.saving.set(false);
          this.formError.set(errorMessage(error));
        }
      });
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;
    this.spotService.remove(target.id).subscribe({
      next: () => {
        this.toast.success('Place supprimée.');
        this.deleteTarget.set(null);
        if (this.selected()?.id === target.id) {
          this.selected.set(null);
        }
        this.load();
      },
      error: (error: Error) => {
        this.toast.error(errorMessage(error));
        this.deleteTarget.set(null);
      }
    });
  }

  label(value: string): string {
    return statusLabel(value) || STATUS_LABELS[value] || value;
  }

  badge(value: string): string {
    return statusClass(value);
  }

  money(value: number): string {
    return money(value);
  }
}
