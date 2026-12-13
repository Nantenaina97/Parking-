import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL, httpParams } from '../api';
import { PageResponse, Role, User } from '../models';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/users`;

  page(params: {
    search?: string;
    role?: string;
    enabled?: boolean | null;
    page?: number;
    size?: number;
  }): Observable<PageResponse<User>> {
    return this.http.get<PageResponse<User>>(this.base, { params: httpParams(params) });
  }

  get(id: number): Observable<User> {
    return this.http.get<User>(`${this.base}/${id}`);
  }

  changeRole(id: number, role: Role): Observable<User> {
    return this.http.patch<User>(`${this.base}/${id}/role`, { role });
  }

  changeStatus(id: number, enabled: boolean): Observable<User> {
    return this.http.patch<User>(`${this.base}/${id}/status`, { enabled });
  }

  remove(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.base}/${id}`);
  }
}
