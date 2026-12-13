import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { errorMessage, statusClass } from '../core/api';
import { ParkingOption, Plan } from '../core/models';
import { ParkingService } from '../core/services/parking.service';
import { PlanService } from '../core/services/plan.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';
import { ConfirmDialogComponent, EmptyStateComponent, ModalComponent } from '../shared/ui';

@Component({
  selector: 'app-plans',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IconComponent,
    ModalComponent,
    ConfirmDialogComponent,
    EmptyStateComponent
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Plans de stationnement</h1>
        <p class="page-subtitle">Organisez les places par rangée, colonne et zone pour chaque parking.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" (click)="openCreate()">
          <app-icon name="plus" [size]="17" /> Nouveau plan
        </button>
      </div>
    </div>

    <div class="toolbar">
      <select class="select" [value]="parkingFilter()" (change)="onParkingFilter($any($event.target).value)">
        <option value="">Tous les parkings</option>
        @for (parking of parkings(); track parking.id) {
          <option [value]="parking.id">{{ parking.name }}</option>
        }
      </select>
      <div class="toolbar-spacer"></div>
      <span class="chip"><app-icon name="layers" [size]="13" /> {{ plans().length }} plan(s)</span>
    </div>

    @if (loading()) {
      <div class="grid grid-3">
        @for (item of [1, 2, 3]; track item) {
          <div class="card"><div class="skeleton skeleton-card"></div></div>
        }
      </div>
    } @else if (plans().length === 0) {
      <div class="card">
        <app-empty-state icon="layers" title="Aucun plan enregistré" text="Créez un plan pour représenter la disposition réelle des places.">
          <button type="button" class="btn btn-primary btn-sm" (click)="openCreate()">
            <app-icon name="plus" [size]="15" /> Créer un plan
          </button>
        </app-empty-state>
      </div>
    } @else {
      <div class="grid grid-auto">
        @for (plan of plans(); track plan.id) {
          <article class="card card-hover">
            <div class="card-header">
              <div>
                <div class="parking-name">{{ plan.name }}</div>
                <div class="parking-address">
                  <app-icon name="parking" [size]="13" /> {{ plan.parkingName || 'Non associé' }}
                </div>
              </div>
              <span class="badge {{ plan.active ? 'badge-actif' : 'badge-inactif' }}">
                {{ plan.active ? 'Actif' : 'Inactif' }}
              </span>
            </div>

            <div
              class="spot-grid"
              [style.grid-template-columns]="'repeat(' + plan.columns + ', minmax(0, 1fr))'"
              style="padding: 12px; gap: 5px"
            >
              @for (cell of cells(plan); track $index) {
                <div class="spot libre" style="min-width: 0; font-size: 9px; aspect-ratio: 1" [title]="'Place ' + (cell + 1)">
                  {{ cell + 1 }}
                </div>
              }
            </div>

            <div class="parking-metrics mt-3">
              <div class="metric">
                <div class="m-label">Rangées</div>
                <div class="m-value">{{ plan.rows }}</div>
              </div>
              <div class="metric">
                <div class="m-label">Colonnes</div>
                <div class="m-value">{{ plan.columns }}</div>
              </div>
              <div class="metric">
                <div class="m-label">Places</div>
                <div class="m-value">{{ plan.spotCount }}</div>
              </div>
            </div>

            @if (plan.zone) {
              <div class="tiny muted mt-2">Zone : {{ plan.zone }}</div>
            }
            @if (plan.description) {
              <p class="muted small mt-2">{{ plan.description }}</p>
            }

            <div class="flex-between mt-3" style="border-top: 1px solid var(--border); padding-top: 12px">
              <a [routerLink]="['/admin/spots']" [queryParams]="{ parkingId: plan.parkingId }" class="btn btn-sm btn-ghost">
                <app-icon name="grid" [size]="14" /> Voir les places
              </a>
              <div class="flex" style="gap: 4px">
                <button type="button" class="btn btn-sm btn-ghost" (click)="openEdit(plan)" title="Modifier">
                  <app-icon name="edit" [size]="15" />
                </button>
                <button type="button" class="btn btn-sm btn-danger" (click)="deleteTarget.set(plan)" title="Supprimer">
                  <app-icon name="trash" [size]="15" />
                </button>
              </div>
            </div>
          </article>
        }
      </div>
    }

    @if (formOpen()) {
      <app-modal [title]="editing() ? 'Modifier le plan' : 'Nouveau plan'"
        subtitle="Définissez la disposition : rangées, colonnes et zone." (closed)="closeForm()">
        <form [formGroup]="form" (ngSubmit)="submit()" id="plan-form">
          <div class="form-grid">
            <div class="field span-2">
              <label class="label" for="pl-name">Nom du plan *</label>
              <input id="pl-name" class="input" formControlName="name" placeholder="Plan principal — Analakely" />
              @if (form.controls.name.touched && form.controls.name.invalid) {
                <span class="error-text">Le nom est obligatoire.</span>
              }
            </div>
            <div class="field span-2">
              <label class="label" for="pl-parking">Parking associé</label>
              <select id="pl-parking" class="select" formControlName="parkingId">
                <option value="">Non associé</option>
                @for (parking of parkings(); track parking.id) {
                  <option [value]="parking.id">{{ parking.name }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label class="label" for="pl-rows">Rangées *</label>
              <input id="pl-rows" type="number" min="1" max="50" class="input" formControlName="rows" />
            </div>
            <div class="field">
              <label class="label" for="pl-cols">Colonnes *</label>
              <input id="pl-cols" type="number" min="1" max="50" class="input" formControlName="columns" />
            </div>
            <div class="field">
              <label class="label" for="pl-zone">Zone</label>
              <input id="pl-zone" class="input" formControlName="zone" placeholder="Zone A" />
            </div>
            <div class="field">
              <label class="label" for="pl-active">Statut</label>
              <select id="pl-active" class="select" formControlName="active">
                <option [value]="true">Actif</option>
                <option [value]="false">Inactif</option>
              </select>
            </div>
            <div class="field span-2">
              <label class="label" for="pl-desc">Description</label>
              <textarea id="pl-desc" class="textarea" formControlName="description" placeholder="Niveau, accès, particularités…"></textarea>
            </div>
          </div>
          @if (formError()) {
            <div class="alert alert-danger mt-3"><app-icon name="alert" [size]="16" /><span>{{ formError() }}</span></div>
          }
        </form>
        <div footer class="flex" style="gap: 10px">
          <button type="button" class="btn btn-ghost" (click)="closeForm()">Annuler</button>
          <button type="submit" form="plan-form" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) { <span class="spinner light"></span> Enregistrement… }
            @else { {{ editing() ? 'Enregistrer' : 'Créer le plan' }} }
          </button>
        </div>
      </app-modal>
    }

    <app-confirm-dialog
      [open]="deleteTarget() !== null"
      title="Supprimer ce plan ?"
      [message]="'Le plan « ' + (deleteTarget()?.name ?? '') + ' » sera supprimé. Les places associées seront conservées mais détachées du plan.'"
      confirmLabel="Supprimer"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    />
  `
})
export class PlansPage implements OnInit {
  private readonly planService = inject(PlanService);
  private readonly parkingService = inject(ParkingService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly plans = signal<Plan[]>([]);
  readonly parkings = signal<ParkingOption[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly formOpen = signal(false);
  readonly formError = signal('');
  readonly editing = signal<Plan | null>(null);
  readonly deleteTarget = signal<Plan | null>(null);
  readonly parkingFilter = signal('');

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    parkingId: [''],
    rows: [4, [Validators.required, Validators.min(1), Validators.max(50)]],
    columns: [6, [Validators.required, Validators.min(1), Validators.max(50)]],
    zone: ['Zone A'],
    description: [''],
    active: [true]
  });

  ngOnInit(): void {
    this.parkingService.options().subscribe({ next: (options) => this.parkings.set(options) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    const parkingId = this.parkingFilter() ? Number(this.parkingFilter()) : null;
    this.planService.list(parkingId).subscribe({
      next: (plans) => {
        this.plans.set(plans);
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.loading.set(false);
        this.toast.error(errorMessage(error));
      }
    });
  }

  onParkingFilter(value: string): void {
    this.parkingFilter.set(value);
    this.load();
  }

  cells(plan: Plan): number[] {
    const total = Math.min(plan.rows * plan.columns, 40);
    return Array.from({ length: total }, (_, index) => index);
  }

  openCreate(): void {
    this.editing.set(null);
    this.formError.set('');
    this.form.reset({
      name: '',
      parkingId: this.parkingFilter() || '',
      rows: 4,
      columns: 6,
      zone: 'Zone A',
      description: '',
      active: true
    });
    this.formOpen.set(true);
  }

  openEdit(plan: Plan): void {
    this.editing.set(plan);
    this.formError.set('');
    this.form.reset({
      name: plan.name,
      parkingId: plan.parkingId ? String(plan.parkingId) : '',
      rows: plan.rows,
      columns: plan.columns,
      zone: plan.zone ?? '',
      description: plan.description ?? '',
      active: plan.active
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
      name: raw.name,
      description: raw.description || null,
      rows: Number(raw.rows),
      columns: Number(raw.columns),
      zone: raw.zone || null,
      parkingId: raw.parkingId ? Number(raw.parkingId) : null,
      active: raw.active
    };
    const current = this.editing();
    const request = current ? this.planService.update(current.id, payload) : this.planService.create(payload);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(current ? 'Plan mis à jour.' : 'Plan créé avec succès.');
        this.closeForm();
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
    this.planService.remove(target.id).subscribe({
      next: () => {
        this.toast.success('Plan supprimé.');
        this.deleteTarget.set(null);
        this.load();
      },
      error: (error: Error) => {
        this.toast.error(errorMessage(error));
        this.deleteTarget.set(null);
      }
    });
  }

  badge(value: boolean): string {
    return value ? statusClass('ACTIF') : statusClass('INACTIF');
  }
}
