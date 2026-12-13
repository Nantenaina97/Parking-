import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { API_URL } from '../api';
import { AuthResponse, User } from '../models';
import { clearSession, readToken, readUser, saveSession, saveUser } from '../session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly userSignal = signal<User | null>(readUser());
  private readonly tokenSignal = signal<string | null>(readToken());

  readonly user = this.userSignal.asReadonly();
  readonly token = this.tokenSignal.asReadonly();
  readonly isAuthenticated = computed(() => !!this.tokenSignal());
  readonly isAdmin = computed(() => this.userSignal()?.role === 'ADMIN');
  readonly isStaff = computed(
    () => this.userSignal()?.role === 'ADMIN' || this.userSignal()?.role === 'GESTIONNAIRE'
  );
  readonly isClient = computed(() => this.userSignal()?.role === 'CLIENT');
  readonly homeRoute = computed(() => (this.isStaff() ? '/admin/dashboard' : '/client'));

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_URL}/auth/login`, { email, password })
      .pipe(tap((response) => this.applySession(response)));
  }

  register(payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phone?: string | null;
  }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_URL}/auth/register`, payload)
      .pipe(tap((response) => this.applySession(response)));
  }

  refresh(): Observable<User> {
    return this.http
      .get<User>(`${API_URL}/auth/me`)
      .pipe(tap((user) => this.updateUser(user)));
  }

  updateProfile(payload: { firstName: string; lastName: string; phone?: string | null }): Observable<User> {
    return this.http
      .put<User>(`${API_URL}/auth/me`, payload)
      .pipe(tap((user) => this.updateUser(user)));
  }

  changePassword(payload: { currentPassword: string; newPassword: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API_URL}/auth/password`, payload);
  }

  /**
   * Recharge le profil courant après une modification (utile si le jeton change de rôle).
   */
  syncSession(user: User): void {
    this.updateUser(user);
  }

  logout(redirect = true): void {
    clearSession();
    this.userSignal.set(null);
    this.tokenSignal.set(null);
    if (redirect) {
      void this.router.navigate(['/login']);
    }
  }

  private applySession(response: AuthResponse): void {
    saveSession(response.token, response.user);
    this.tokenSignal.set(response.token);
    this.userSignal.set(response.user);
  }

  private updateUser(user: User): void {
    saveUser(user);
    this.userSignal.set(user);
  }
}
