import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL, httpParams } from '../api';
import { PageResponse, Spot, SpotRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class SpotService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/spots`;

  page(params: {
    parkingId?: number | null;
    status?: string;
    type?: string;
    search?: string;
    page?: number;
    size?: number;
  }): Observable<PageResponse<Spot>> {
    return this.http.get<PageResponse<Spot>>(this.base, { params: httpParams(params) });
  }

  grid(parkingId: number): Observable<Spot[]> {
    return this.http.get<Spot[]>(`${this.base}/parking/${parkingId}`);
  }

  free(parkingId: number): Observable<Spot[]> {
    return this.http.get<Spot[]>(`${this.base}/parking/${parkingId}/free`);
  }

  get(id: number): Observable<Spot> {
    return this.http.get<Spot>(`${this.base}/${id}`);
  }

  create(payload: SpotRequest): Observable<Spot> {
    return this.http.post<Spot>(this.base, payload);
  }

  bulk(payload: {
    parkingId: number;
    rows: number;
    columns: number;
    prefix: string;
    zone?: string | null;
    type?: string;
    planId?: number | null;
  }): Observable<Spot[]> {
    return this.http.post<Spot[]>(`${this.base}/bulk`, payload);
  }

  update(id: number, payload: SpotRequest): Observable<Spot> {
    return this.http.put<Spot>(`${this.base}/${id}`, payload);
  }

  remove(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.base}/${id}`);
  }
}
