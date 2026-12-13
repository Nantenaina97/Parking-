import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { dateTimeLabel, errorMessage, money, statusClass, statusLabel } from '../core/api';
import { PageResponse, Payment, PaymentMethod } from '../core/models';
import { PaymentService } from '../core/services/payment.service';
import { ReservationService } from '../core/services/reservation.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';
import { ArPipe, EmptyStateComponent, ModalComponent, PaginationComponent } from '../shared/ui';

@Component({
  selector: 'app-client-payments',
  imports: [ReactiveFormsModule, IconComponent, ArPipe, ModalComponent, EmptyStateComponent, PaginationComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Mes paiements</h1>
        <p class="page-subtitle">Déclarez vos paiements et suivez leur validation par le gestionnaire.</p>
      </div>
    </div>

    <div class="toolbar">
      <select class="select" [value]="status()" (change)="onFilter($any($event.target).value)">
        <option value="">Tous les statuts</option>
        <option value="EN_ATTENTE">En attente</option>
        <option value="PAYE">Payés</option>
        <option value="REMBOURSE">Remboursés</option>
      </select>
      <div class="toolbar-spacer"></div>
      <span class="chip"><app-icon name="wallet" [size]="13" /> {{ pageData()?.totalElements ?? 0 }} paiement(s)</span>
    </div>

    @if (loading()) {
      <div class="card">
        @for (item of [1, 2, 3]; track item) { <div class="skeleton skeleton-row"></div> }
      </div>
    } @else if (payments().length === 0) {
      <div class="card">
        <app-empty-state icon="wallet" title="Aucun paiement" text="Vos paiements apparaîtront ici après une réservation." />
      </div>
    } @else {
      <div class="card" style="padding: 0; overflow: hidden">
        <div class="table-wrap" style="border: none">
          <table class="table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Réservation</th>
                <th>Montant</th>
                <th>Moyen</th>
                <th>Statut</th>
                <th>Date</th>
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
                  <td class="cell-strong nowrap">{{ payment.amount | ar }}</td>
                  <td>{{ label(payment.method) }}</td>
                  <td><span class="badge {{ badge(payment.status) }}">{{ label(payment.status) }}</span></td>
                  <td class="nowrap">{{ payment.paidAt ? dateTime(payment.paidAt) : dateTime(payment.createdAt) }}</td>
                  <td>
                    <div class="actions">
                      @if (payment.status === 'EN_ATTENTE') {
                        <button type="button" class="btn btn-sm btn-primary" (click)="openDeclare(payment)">
                          <app-icon name="card" [size]="14" /> Payer
                        </button>
                      }
                      <button type="button" class="btn btn-sm btn-ghost" (click)="downloadInvoice(payment)" title="Facture PDF">
                        <app-icon name="download" [size]="14" />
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

    @if (declareTarget(); as payment) {
      <app-modal title="Déclarer un paiement" [subtitle]="'Réservation ' + payment.reservationReference + ' — ' + (payment.amount | ar)" (closed)="declareTarget.set(null)">
        <form [formGroup]="form" (ngSubmit)="submit()" id="declare-form">
          <div class="field mb-3">
            <label class="label" for="d-method">Moyen de paiement *</label>
            <select id="d-method" class="select" formControlName="method">
              <option value="MOBILE_MONEY">Mobile Money</option>
              <option value="ESPECES">Espèces (au guichet)</option>
              <option value="CARTE_BANCAIRE">Carte bancaire</option>
              <option value="VIREMENT">Virement</option>
            </select>
          </div>
          <div class="field mb-3">
            <label class="label" for="d-ref">Référence de transaction</label>
            <input id="d-ref" class="input" formControlName="transactionRef" placeholder="N° de transaction, reçu…" />
          </div>
          <div class="field">
            <label class="label" for="d-notes">Notes</label>
            <textarea id="d-notes" class="textarea" formControlName="notes" placeholder="Informations complémentaires…"></textarea>
          </div>
          <div class="alert alert-warning mt-3">
            <app-icon name="alert" [size]="16" />
            <span>Le paiement ne sera marqué « payé » qu'après validation réelle par un gestionnaire.</span>
          </div>
          @if (formError()) {
            <div class="alert alert-danger mt-3"><app-icon name="alert" [size]="16" /><span>{{ formError() }}</span></div>
          }
        </form>
        <div footer class="flex" style="gap: 10px">
          <button type="button" class="btn btn-ghost" (click)="declareTarget.set(null)">Annuler</button>
          <button type="submit" form="declare-form" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) { <span class="spinner light"></span> Envoi… } @else { Déclarer le paiement }
          </button>
        </div>
      </app-modal>
    }
  `
})
export class ClientPaymentsPage implements OnInit {
  private readonly paymentService = inject(PaymentService);
  private readonly reservationService = inject(ReservationService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly payments = signal<Payment[]>([]);
  readonly pageData = signal<PageResponse<Payment> | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly status = signal('');
  readonly declareTarget = signal<Payment | null>(null);
  readonly formError = signal('');
  readonly page = signal(0);
  readonly pageSize = 10;

  readonly form = this.fb.nonNullable.group({
    method: ['MOBILE_MONEY' as PaymentMethod, Validators.required],
    transactionRef: [''],
    notes: ['']
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.paymentService
      .page({ status: this.status(), page: this.page(), size: this.pageSize })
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

  onFilter(value: string): void {
    this.status.set(value);
    this.page.set(0);
    this.load();
  }

  goToPage(page: number): void {
    this.page.set(page);
    this.load();
  }

  openDeclare(payment: Payment): void {
    this.declareTarget.set(payment);
    this.formError.set('');
    this.form.reset({ method: 'MOBILE_MONEY', transactionRef: '', notes: '' });
  }

  submit(): void {
    const target = this.declareTarget();
    if (!target || this.saving()) return;
    this.saving.set(true);
    this.formError.set('');
    const raw = this.form.getRawValue();
    this.paymentService
      .declare(target.reservationId, {
        method: raw.method,
        transactionRef: raw.transactionRef || null,
        notes: raw.notes || null
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success('Paiement déclaré. Il sera validé par un gestionnaire.');
          this.declareTarget.set(null);
          this.load();
        },
        error: (error: Error) => {
          this.saving.set(false);
          this.formError.set(errorMessage(error));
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
