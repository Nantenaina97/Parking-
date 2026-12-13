import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { errorMessage } from '../core/api';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-register',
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
            <div style="color: #94a3b8; font-size: 10.5px; letter-spacing: 0.12em; text-transform: uppercase">Espace client</div>
          </div>
        </div>

        <div>
          <h1 class="auth-headline">Votre place, réservée en quelques secondes.</h1>
          <p class="auth-sub">
            Créez votre compte, choisissez un parking, sélectionnez un créneau : le prix est calculé automatiquement
            et votre place est garantie.
          </p>
          <div class="auth-features">
            <div class="auth-feature">
              <div class="auth-feature-icon"><app-icon name="map-pin" [size]="19" /></div>
              <div>
                <div class="auth-feature-title">Parkings disponibles en temps réel</div>
                <div class="auth-feature-text">Visualisez les places libres avant de réserver.</div>
              </div>
            </div>
            <div class="auth-feature">
              <div class="auth-feature-icon"><app-icon name="clock" [size]="19" /></div>
              <div>
                <div class="auth-feature-title">Tarification transparente</div>
                <div class="auth-feature-text">Montant calculé à l'heure commencée, plafonné au tarif journalier.</div>
              </div>
            </div>
            <div class="auth-feature">
              <div class="auth-feature-icon"><app-icon name="invoice" [size]="19" /></div>
              <div>
                <div class="auth-feature-title">Factures téléchargeables</div>
                <div class="auth-feature-text">Retrouvez l'historique de vos réservations et paiements.</div>
              </div>
            </div>
          </div>
        </div>

        <div class="auth-stats">
          <div>
            <div class="auth-stat-value">Simple</div>
            <div class="auth-stat-label">Réservation en 3 étapes</div>
          </div>
          <div>
            <div class="auth-stat-value">Ar</div>
            <div class="auth-stat-label">Paiement local</div>
          </div>
        </div>
      </section>

      <section class="auth-panel">
        <div class="auth-card">
          <div class="auth-logo-mobile">
            <div class="brand-logo" style="width: 38px; height: 38px"><app-icon name="parking" [size]="20" /></div>
            <strong style="color: var(--primary)">Parking Management</strong>
          </div>

          <h1 class="auth-title">Créer un compte</h1>
          <p class="auth-subtitle">Quelques informations suffisent pour commencer à réserver.</p>

          @if (error()) {
            <div class="alert alert-danger mt-3">
              <app-icon name="alert" [size]="16" />
              <span>{{ error() }}</span>
            </div>
          }

          <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()">
            <div class="form-grid">
              <div class="field">
                <label class="label" for="firstName">Prénom</label>
                <input id="firstName" class="input" formControlName="firstName" placeholder="Hery" autocomplete="given-name" />
                @if (form.controls.firstName.touched && form.controls.firstName.invalid) {
                  <span class="error-text">Le prénom est obligatoire.</span>
                }
              </div>
              <div class="field">
                <label class="label" for="lastName">Nom</label>
                <input id="lastName" class="input" formControlName="lastName" placeholder="Rasoa" autocomplete="family-name" />
                @if (form.controls.lastName.touched && form.controls.lastName.invalid) {
                  <span class="error-text">Le nom est obligatoire.</span>
                }
              </div>
            </div>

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
              <label class="label" for="phone">Téléphone (optionnel)</label>
              <div class="input-group">
                <span class="input-icon"><app-icon name="phone" [size]="17" /></span>
                <input id="phone" class="input" formControlName="phone" placeholder="+261 34 00 000 00" autocomplete="tel" />
              </div>
            </div>

            <div class="form-grid">
              <div class="field">
                <label class="label" for="password">Mot de passe</label>
                <input id="password" type="password" class="input" formControlName="password" placeholder="6 caractères min." autocomplete="new-password" />
                @if (form.controls.password.touched && form.controls.password.invalid) {
                  <span class="error-text">6 caractères minimum.</span>
                }
              </div>
              <div class="field">
                <label class="label" for="confirmPassword">Confirmation</label>
                <input id="confirmPassword" type="password" class="input" formControlName="confirmPassword" placeholder="Répétez" autocomplete="new-password" />
                @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) {
                  <span class="error-text">Les mots de passe ne correspondent pas.</span>
                }
              </div>
            </div>

            <button type="submit" class="btn btn-primary btn-lg btn-block mt-1" [disabled]="loading() || form.invalid">
              @if (loading()) {
                <span class="spinner light"></span> Création…
              } @else {
                Créer mon compte <app-icon name="arrow-right" [size]="17" />
              }
            </button>
          </form>

          <p class="auth-footnote">
            Déjà inscrit ? <a routerLink="/login">Se connecter</a>
          </p>
        </div>
      </section>
    </div>
  `
})
export class RegisterPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(80)]],
      lastName: ['', [Validators.required, Validators.maxLength(80)]],
      email: ['', [Validators.required, Validators.email]],
      phone: [''],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    },
    { validators: passwordsMatch }
  );

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { firstName, lastName, email, phone, password } = this.form.getRawValue();
    this.auth.register({ firstName, lastName, email, phone: phone || null, password }).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.toast.success(`Compte créé. Bienvenue ${response.user.fullName} !`);
        void this.router.navigateByUrl('/client');
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(errorMessage(error));
      }
    });
  }
}
