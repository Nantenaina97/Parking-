import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL, httpParams } from '../api';
import { FinanceSummary, PageResponse, Payment, PaymentMethod } from '../models';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/payments`;

  page(params: {
    search?: string;
    status?: string;
    method?: string;
    parkingId?: number | null;
    page?: number;
    size?: number;
  }): Observable<PageResponse<Payment>> {
    return this.http.get<PageResponse<Payment>>(this.base, { params: httpParams(params) });
  }

  summary(parkingId?: number | null): Observable<FinanceSummary> {
    return this.http.get<FinanceSummary>(`${this.base}/summary`, { params: httpParams({ parkingId }) });
  }

  methods(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/methods`);
  }

  get(id: number): Observable<Payment> {
    return this.http.get<Payment>(`${this.base}/${id}`);
  }

  declare(
    reservationId: number,
    payload: { method: PaymentMethod; transactionRef?: string | null; notes?: string | null }
  ): Observable<Payment> {
    return this.http.post<Payment>(`${this.base}/reservation/${reservationId}`, payload);
  }

  validate(id: number): Observable<Payment> {
    return this.http.post<Payment>(`${this.base}/${id}/validate`, {});
  }

  refund(id: number): Observable<Payment> {
    return this.http.post<Payment>(`${this.base}/${id}/refund`, {});
  }
}
