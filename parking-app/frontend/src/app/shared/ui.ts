import { Component, Pipe, PipeTransform, computed, inject, input, output } from '@angular/core';

import { money } from '../core/api';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from './icon.component';

@Pipe({ name: 'ar' })
export class ArPipe implements PipeTransform {
  transform(value: number | null | undefined, compact = false): string {
    return money(value, compact);
  }
}

@Component({
  selector: 'app-stat-card',
  imports: [IconComponent],
  template: `
    <div class="stat-card">
      <div class="stat-top">
        <div class="stat-icon {{ tone() }}">
          <app-icon [name]="icon()" [size]="20" />
        </div>
        @if (badge()) {
          <span class="badge badge-plain {{ badgeClass() }}">{{ badge() }}</span>
        }
      </div>
      <div class="stat-label">{{ label() }}</div>
      <div class="stat-value">{{ value() }} @if (unit()) {<span class="unit">{{ unit() }}</span>}</div>
      @if (foot()) {
        <div class="stat-foot">
          @if (trend()) {
            <span class="stat-trend" [class.down]="trendDown()">
              <app-icon name="trending" [size]="13" />{{ trend() }}
            </span>
          }
          <span>{{ foot() }}</span>
        </div>
      }
    </div>
  `
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input('activity');
  readonly tone = input('default');
  readonly unit = input('');
  readonly foot = input('');
  readonly trend = input('');
  readonly trendDown = input(false);
  readonly badge = input('');
  readonly badgeClass = input('badge-neutral');
}

@Component({
  selector: 'app-empty-state',
  imports: [IconComponent],
  template: `
    <div class="empty-state">
      <div class="empty-icon"><app-icon [name]="icon()" [size]="26" /></div>
      <div class="empty-title">{{ title() }}</div>
      <p class="empty-text">{{ text() }}</p>
      <div class="mt-3"><ng-content /></div>
    </div>
  `
})
export class EmptyStateComponent {
  readonly icon = input('search');
  readonly title = input.required<string>();
  readonly text = input('');
}

@Component({
  selector: 'app-pagination',
  imports: [IconComponent],
  template: `
    @if (totalPages() > 1 || totalElements() > 0) {
      <div class="pagination">
        <span class="muted small">
          {{ rangeStart() }}–{{ rangeEnd() }} sur {{ totalElements() }} résultat{{ totalElements() > 1 ? 's' : '' }}
        </span>
        <div class="pages">
          <button class="page-btn" [disabled]="page() === 0" (click)="go(page() - 1)" aria-label="Page précédente">
            <app-icon name="chevron-left" [size]="15" />
          </button>
          @for (p of visiblePages(); track p) {
            <button class="page-btn" [class.active]="p === page()" (click)="go(p)">{{ p + 1 }}</button>
          }
          <button class="page-btn" [disabled]="page() >= totalPages() - 1" (click)="go(page() + 1)" aria-label="Page suivante">
            <app-icon name="chevron-right" [size]="15" />
          </button>
        </div>
      </div>
    }
  `
})
export class PaginationComponent {
  readonly page = input(0);
  readonly totalPages = input(0);
  readonly totalElements = input(0);
  readonly size = input(10);
  readonly pageChange = output<number>();

  readonly visiblePages = computed(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 0) return [];
    const start = Math.max(0, Math.min(current - 2, total - 5));
    const end = Math.min(total, start + 5);
    const pages: number[] = [];
    for (let i = start; i < end; i++) pages.push(i);
    return pages;
  });

  readonly rangeStart = computed(() =>
    this.totalElements() === 0 ? 0 : this.page() * this.size() + 1
  );
  readonly rangeEnd = computed(() => Math.min(this.totalElements(), (this.page() + 1) * this.size()));

  go(page: number): void {
    if (page < 0 || page >= this.totalPages() || page === this.page()) return;
    this.pageChange.emit(page);
  }
}

@Component({
  selector: 'app-modal',
  imports: [IconComponent],
  host: { '(document:keydown.escape)': 'onEscape()' },
  template: `
    <div class="modal-backdrop" (click)="onBackdrop()">
      <div class="modal {{ size() }}" role="dialog" aria-modal="true" [attr.aria-label]="title()" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <div>
            <div class="modal-title">{{ title() }}</div>
            @if (subtitle()) {
              <div class="modal-subtitle">{{ subtitle() }}</div>
            }
          </div>
          <button type="button" class="icon-btn" (click)="closed.emit()" aria-label="Fermer">
            <app-icon name="x" [size]="17" />
          </button>
        </div>
        <div class="modal-body"><ng-content /></div>
        <div class="modal-footer"><ng-content select="[footer]" /></div>
      </div>
    </div>
  `
})
export class ModalComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly size = input('');
  readonly dismissible = input(true);
  readonly closed = output<void>();

  onBackdrop(): void {
    if (this.dismissible()) this.closed.emit();
  }

  onEscape(): void {
    if (this.dismissible()) this.closed.emit();
  }
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [IconComponent],
  template: `
    @if (open()) {
      <div class="modal-backdrop" (click)="cancelled.emit()">
        <div class="modal sm" role="alertdialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="modal-body" style="padding: 26px 24px 8px">
            <div class="flex" style="align-items: flex-start; gap: 14px">
              <div class="stat-icon {{ tone() === 'danger' ? 'danger' : 'accent' }}" style="width: 46px; height: 46px">
                <app-icon [name]="tone() === 'danger' ? 'alert' : 'info'" [size]="22" />
              </div>
              <div class="grow">
                <div class="modal-title">{{ title() }}</div>
                <p class="muted small mt-1">{{ message() }}</p>
              </div>
            </div>
          </div>
          <div class="modal-footer" style="border-top: none; background: #fff">
            <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">{{ cancelLabel() }}</button>
            <button type="button" class="btn {{ tone() === 'danger' ? 'btn-danger' : 'btn-primary' }}" (click)="confirmed.emit()">
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input('Confirmer l’action');
  readonly message = input('Cette action est irréversible.');
  readonly confirmLabel = input('Confirmer');
  readonly cancelLabel = input('Annuler');
  readonly tone = input<'danger' | 'primary'>('danger');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}

@Component({
  selector: 'app-toast-stack',
  imports: [IconComponent],
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast {{ toast.type }}" role="status">
          <div class="toast-icon">
            <app-icon [name]="iconFor(toast.type)" [size]="19" />
          </div>
          <div class="grow">
            <div class="toast-title">{{ toast.title }}</div>
            @if (toast.message) {
              <div class="toast-message">{{ toast.message }}</div>
            }
          </div>
          <button type="button" class="icon-btn" style="width: 26px; height: 26px; border: none" (click)="toasts.dismiss(toast.id)" aria-label="Fermer">
            <app-icon name="x" [size]="14" />
          </button>
        </div>
      }
    </div>
  `
})
export class ToastStackComponent {
  readonly toasts = inject(ToastService);

  iconFor(type: string): string {
    switch (type) {
      case 'success':
        return 'check-circle';
      case 'error':
        return 'alert';
      case 'warning':
        return 'alert';
      default:
        return 'info';
    }
  }
}
