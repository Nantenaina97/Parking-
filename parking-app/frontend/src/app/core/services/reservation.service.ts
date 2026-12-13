import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL, httpParams } from '../api';
import { PageResponse, Reservation, ReservationRequest, Spot } from '../models';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/reservations`;

  page(params: {
    search?: string;
    status?: string;
    parkingId?: number | null;
    page?: number;
    size?: number;
  }): Observable<PageResponse<Reservation>> {
    return this.http.get<PageResponse<Reservation>>(this.base, { params: httpParams(params) });
  }

  my(): Observable<Reservation[]> {
    return this.http.get<Reservation[]>(`${this.base}/my`);
  }

  availability(parkingId: number, start: string, end: string): Observable<Spot[]> {
    return this.http.get<Spot[]>(`${this.base}/availability`, {
      params: httpParams({ parkingId, start, end })
    });
  }

  get(id: number): Observable<Reservation> {
    return this.http.get<Reservation>(`${this.base}/${id}`);
  }

  create(payload: ReservationRequest): Observable<Reservation> {
    return this.http.post<Reservation>(this.base, payload);
  }

  update(id: number, payload: ReservationRequest): Observable<Reservation> {
    return this.http.put<Reservation>(`${this.base}/${id}`, payload);
  }

  confirm(id: number): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.base}/${id}/confirm`, {});
  }

  checkIn(id: number): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.base}/${id}/check-in`, {});
  }

  checkOut(id: number): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.base}/${id}/check-out`, {});
  }

  cancel(id: number): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.base}/${id}/cancel`, {});
  }

  invoice(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/invoice`, { responseType: 'blob' });
  }
}
