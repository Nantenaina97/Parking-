import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL, httpParams } from '../api';
import { Plan, PlanRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class PlanService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/plans`;

  list(parkingId?: number | null): Observable<Plan[]> {
    return this.http.get<Plan[]>(this.base, { params: httpParams({ parkingId }) });
  }

  get(id: number): Observable<Plan> {
    return this.http.get<Plan>(`${this.base}/${id}`);
  }

  create(payload: PlanRequest): Observable<Plan> {
    return this.http.post<Plan>(this.base, payload);
  }

  update(id: number, payload: PlanRequest): Observable<Plan> {
    return this.http.put<Plan>(`${this.base}/${id}`, payload);
  }

  remove(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.base}/${id}`);
  }
}
