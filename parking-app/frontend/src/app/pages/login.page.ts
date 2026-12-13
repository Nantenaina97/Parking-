import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { errorMessage } from '../core/api';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="auth-shell">
      <section class="auth-brand">
        <div class="flex" style="gap: 12px">
          <div class="brand-logo" style="width: 44px; height: 44px">
            <app-icon name="parking" [size]="24" [strokeWidth]="2.1" />
          </div>
          <div>
            <div style="color: #fff; font-weight: 750; font-size: 16px">Parking Management</div>
            <div style="color: #94a3b8; font-size: 10.5px; letter-spacing: 0.12em; text-transform: uppercase">Antananarivo</div>
          </div>
        </div>

        <div>
          <h1 class="auth-headline">Pilotez vos parkings avec précision.</h1>
          <p class="auth-sub">
            Une plateforme unique pour gérer les places, les réservations, les encaissements et la facturation —
            en temps réel, sur ordinateur comme sur mobile.
          </p>

          <div class="auth-features">
            <div class="auth-feature">
              <div class="auth-feature-icon"><app-icon name="gauge" [size]="19" /></div>
              <div>
                <div class="auth-feature-title">Occupation en temps réel</div>
                <div class="auth-feature-text">Suivez chaque place libre, occupée ou réservée instantanément.</div>
              </div>
            </div>
            <div class="auth-feature">
              <div class="auth-feature-icon"><app-icon name="wallet" [size]="19" /></div>
              <div>
                <div class="auth-feature-title">Encaissements maîtrisés</div>
                <div class="auth-feature-text">Espèces, Mobile Money et carte, avec validation obligatoire.</div>
              </div>
            </div>
            <div class="auth-feature">
              <div class="auth-feature-icon"><app-icon name="invoice" [size]="19" /></div>
              <div>
                <div class="auth-feature-title">Facturation automatique</div>
                <div class="auth-feature-text">Tarification à l'heure et factures PDF prêtes à imprimer.</div>
              </div>
            </div>
          </div>
        </div>

        <div class="auth-stats">
          <div>
            <div class="auth-stat-value">24/7</div>
            <div class="auth-stat-label">Disponibilité</div>
          </div>
          <div>
            <div class="auth-stat-value">Ar</div>
            <div class="auth-stat-label">Devise locale</div>
          </div>
          <div>
            <div class="auth-stat-value">3</div>
            <div class="auth-stat-label">Rôles sécurisés</div>
          </div>
        </div>
      </section>

      <section class="auth-panel">
        <div class="auth-card">
          <div class="auth-logo-mobile">
            <div class="brand-logo" style="width: 38px; height: 38px"><app-icon name="parking" [size]="20" /></div>
            <strong style="color: var(--primary)">Parking Management</strong>
          </div>

          <h1 class="auth-title">Connexion</h1>
          <p class="auth-subtitle">Accédez à votre espace de gestion ou à votre espace client.</p>

          @if (expired()) {
            <div class="alert alert-warning mt-3">
              <app-icon name="alert" [size]="16" />
              <span>Votre session a expiré. Veuillez vous reconnecter.</span>
            </div>
          }

          @if (error()) {
            <div class="alert alert-danger mt-3">
              <app-icon name="alert" [size]="16" />
              <span>{{ error() }}</span>
            </div>
          }

          <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()">
            <div class="field">
              <label class="label" for="email">Adresse email</label>
              <div class="input-group">
                <span class="input-icon"><app-icon name="mail" [size]="17" /></span>
                <input id="email" type="email" class="input" formControlName="email" placeholder="vous@exemple.mg" autocomplete="email" />
              </div>
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <span class="error-text">Saisissez une adresse email valide.</span>
              }
            </div>

            <div class="field">
              <label class="label" for="password">Mot de passe</label>
              <div class="input-group">
                <span class="input-icon"><app-icon name="lock" [size]="17" /></span>
                <input
                  id="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  class="input"
                  formControlName="password"
                  placeholder="Votre mot de passe"
                  autocomplete="current-password"
                />
                <button type="button" class="icon-btn input-action" style="border: none; width: 32px; height: 32px" (click)="showPassword.set(!showPassword())" aria-label="Afficher le mot de passe">
                  <app-icon name="eye" [size]="16" />
                </button>
              </div>
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <span class="error-text">Le mot de passe est obligatoire.</span>
              }
            </div>

            <button type="submit" class="btn btn-primary btn-lg btn-block mt-1" [disabled]="loading() || form.invalid">
              @if (loading()) {
                <span class="spinner light"></span> Connexion…
              } @else {
                Se connecter <app-icon name="arrow-right" [size]="17" />
              }
            </button>
          </form>

          <div class="demo-accounts">
            <strong>Comptes de démonstration :</strong>
            <div class="mt-1">
              <button type="button" (click)="fill('admin@parking.mg', 'Admin@123')">Administrateur</button> •
              <button type="button" (click)="fill('gestionnaire@parking.mg', 'Gestion@123')">Gestionnaire</button> •
              <button type="button" (click)="fill('client@parking.mg', 'Client@123')">Client</button>
            </div>
          </div>

          <p class="auth-footnote">
            Pas encore de compte ? <a routerLink="/register">Créer un compte client</a>
          </p>
        </div>
      </section>
    </div>
  `
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);
  readonly expired = signal(this.route.snapshot.queryParamMap.get('expired') === '1');

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  fill(email: string, password: string): void {
    this.form.setValue({ email, password });
    this.error.set('');
  }

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.toast.success(`Bienvenue ${response.user.fullName} !`);
        const redirect = this.route.snapshot.queryParamMap.get('redirect');
        const fallback = response.user.role === 'CLIENT' ? '/client' : '/admin/dashboard';
        void this.router.navigateByUrl(redirect || fallback);
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(errorMessage(error));
      }
    });
  }
}
