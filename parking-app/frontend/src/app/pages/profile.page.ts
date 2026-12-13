import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { dateLabel, errorMessage, initials, statusLabel } from '../core/api';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, IconComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Mon profil</h1>
        <p class="page-subtitle">Gérez vos informations personnelles et votre mot de passe.</p>
      </div>
    </div>

    <div class="grid grid-2" style="align-items: start">
      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Informations personnelles</div>
            <div class="card-subtitle">Ces informations apparaissent sur vos réservations.</div>
          </div>
        </div>

        <div class="flex mb-4" style="gap: 14px">
          <div class="avatar lg">{{ initials(auth.user()?.fullName ?? '') }}</div>
          <div>
            <div class="bold" style="font-size: 16px; color: var(--primary)">{{ auth.user()?.fullName }}</div>
            <div class="muted small">{{ auth.user()?.email }}</div>
            <span class="badge badge-plain badge-info mt-1">{{ label(auth.user()?.role) }}</span>
          </div>
        </div>

        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()">
          <div class="form-grid">
            <div class="field">
              <label class="label" for="pf-first">Prénom</label>
              <input id="pf-first" class="input" formControlName="firstName" />
              @if (profileForm.controls.firstName.touched && profileForm.controls.firstName.invalid) {
                <span class="error-text">Le prénom est obligatoire.</span>
              }
            </div>
            <div class="field">
              <label class="label" for="pf-last">Nom</label>
              <input id="pf-last" class="input" formControlName="lastName" />
              @if (profileForm.controls.lastName.touched && profileForm.controls.lastName.invalid) {
                <span class="error-text">Le nom est obligatoire.</span>
              }
            </div>
            <div class="field">
              <label class="label" for="pf-email">Email</label>
              <input id="pf-email" class="input" [value]="auth.user()?.email" disabled />
            </div>
            <div class="field">
              <label class="label" for="pf-phone">Téléphone</label>
              <input id="pf-phone" class="input" formControlName="phone" placeholder="+261 34 00 000 00" />
            </div>
          </div>
          <div class="flex mt-4" style="gap: 10px">
            <button type="submit" class="btn btn-primary" [disabled]="savingProfile()">
              @if (savingProfile()) { <span class="spinner light"></span> Enregistrement… } @else { Enregistrer les modifications }
            </button>
          </div>
        </form>

        <div class="kv mt-4" style="border-top: 1px solid var(--border); padding-top: 14px">
          <div class="kv-row"><span class="kv-label">Compte créé le</span><span class="kv-value">{{ date(auth.user()?.createdAt) }}</span></div>
          <div class="kv-row"><span class="kv-label">Identifiant</span><span class="kv-value">#{{ auth.user()?.id }}</span></div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Sécurité</div>
            <div class="card-subtitle">Modifiez votre mot de passe régulièrement.</div>
          </div>
          <div class="stat-icon navy"><app-icon name="shield" [size]="20" /></div>
        </div>

        <form [formGroup]="passwordForm" (ngSubmit)="savePassword()">
          <div class="col" style="gap: 16px">
            <div class="field">
              <label class="label" for="pw-current">Mot de passe actuel</label>
              <input id="pw-current" type="password" class="input" formControlName="currentPassword" autocomplete="current-password" />
              @if (passwordForm.controls.currentPassword.touched && passwordForm.controls.currentPassword.invalid) {
                <span class="error-text">Saisissez votre mot de passe actuel.</span>
              }
            </div>
            <div class="field">
              <label class="label" for="pw-new">Nouveau mot de passe</label>
              <input id="pw-new" type="password" class="input" formControlName="newPassword" autocomplete="new-password" />
              @if (passwordForm.controls.newPassword.touched && passwordForm.controls.newPassword.invalid) {
                <span class="error-text">6 caractères minimum.</span>
              }
            </div>
            <div class="field">
              <label class="label" for="pw-confirm">Confirmer le mot de passe</label>
              <input id="pw-confirm" type="password" class="input" formControlName="confirmPassword" autocomplete="new-password" />
            </div>
          </div>
          @if (passwordError()) {
            <div class="alert alert-danger mt-3"><app-icon name="alert" [size]="16" /><span>{{ passwordError() }}</span></div>
          }
          <button type="submit" class="btn btn-dark mt-4" [disabled]="savingPassword()">
            @if (savingPassword()) { <span class="spinner light"></span> Mise à jour… } @else { Modifier le mot de passe }
          </button>
        </form>

        <div class="alert alert-info mt-4">
          <app-icon name="info" [size]="16" />
          <span>Les mots de passe sont chiffrés avec BCrypt. Votre session reste active après la modification.</span>
        </div>
      </section>
    </div>
  `
})
export class ProfilePage implements OnInit {
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly savingProfile = signal(false);
  readonly savingPassword = signal(false);
  readonly passwordError = signal('');

  readonly profileForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['']
  });

  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', Validators.required]
  });

  ngOnInit(): void {
    const user = this.auth.user();
    this.profileForm.reset({
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      phone: user?.phone ?? ''
    });
  }

  saveProfile(): void {
    if (this.profileForm.invalid || this.savingProfile()) {
      this.profileForm.markAllAsTouched();
      return;
    }
    this.savingProfile.set(true);
    const raw = this.profileForm.getRawValue();
    this.auth.updateProfile({ firstName: raw.firstName, lastName: raw.lastName, phone: raw.phone || null }).subscribe({
      next: (user) => {
        this.savingProfile.set(false);
        this.toast.success('Profil mis à jour.');
        this.auth.syncSession(user);
      },
      error: (error: Error) => {
        this.savingProfile.set(false);
        this.toast.error(errorMessage(error));
      }
    });
  }

  savePassword(): void {
    this.passwordError.set('');
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    const raw = this.passwordForm.getRawValue();
    if (raw.newPassword !== raw.confirmPassword) {
      this.passwordError.set('Les deux mots de passe ne correspondent pas.');
      return;
    }
    this.savingPassword.set(true);
    this.auth.changePassword({ currentPassword: raw.currentPassword, newPassword: raw.newPassword }).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.toast.success('Mot de passe modifié avec succès.');
        this.passwordForm.reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
      },
      error: (error: Error) => {
        this.savingPassword.set(false);
        this.passwordError.set(errorMessage(error));
      }
    });
  }

  initials(value: string): string {
    return initials(value);
  }

  date(value?: string | null): string {
    return dateLabel(value);
  }

  label(value?: string | null): string {
    return statusLabel(value);
  }
}
