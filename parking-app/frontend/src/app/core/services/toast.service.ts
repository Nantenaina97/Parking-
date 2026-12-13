import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  type: ToastType;
  title: string;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private counter = 0;
  readonly toasts = signal<Toast[]>([]);

  success(message: string, title = 'Succès'): void {
    this.push('success', title, message);
  }

  error(message: string, title = 'Erreur'): void {
    this.push('error', title, message);
  }

  info(message: string, title = 'Information'): void {
    this.push('info', title, message);
  }

  warning(message: string, title = 'Attention'): void {
    this.push('warning', title, message);
  }

  dismiss(id: number): void {
    this.toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  private push(type: ToastType, title: string, message?: string): void {
    const id = ++this.counter;
    this.toasts.update((toasts) => [...toasts, { id, type, title, message }]);
    window.setTimeout(() => this.dismiss(id), 5200);
  }
}
