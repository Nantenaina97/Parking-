import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL, httpParams } from '../api';
import { PageResponse, Parking, ParkingOption, ParkingRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class ParkingService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/parkings`;

  page(params: {
    search?: string;
    status?: string;
    page?: number;
    size?: number;
  }): Observable<PageResponse<Parking>> {
    return this.http.get<PageResponse<Parking>>(this.base, { params: httpParams(params) });
  }

  all(): Observable<Parking[]> {
    return this.http.get<Parking[]>(`${this.base}/all`);
  }

  publicList(): Observable<Parking[]> {
    return this.http.get<Parking[]>(`${this.base}/public`);
  }

  options(): Observable<ParkingOption[]> {
    return this.http.get<ParkingOption[]>(`${this.base}/options`);
  }

  get(id: number): Observable<Parking> {
    return this.http.get<Parking>(`${this.base}/${id}`);
  }

  create(payload: ParkingRequest): Observable<Parking> {
    return this.http.post<Parking>(this.base, payload);
  }

  update(id: number, payload: ParkingRequest): Observable<Parking> {
    return this.http.put<Parking>(`${this.base}/${id}`, payload);
  }

  remove(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.base}/${id}`);
  }
}
