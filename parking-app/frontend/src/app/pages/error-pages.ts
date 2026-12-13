import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../core/services/auth.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, IconComponent],
  template: `
    <div class="auth-panel" style="min-height: 100vh; background: var(--bg)">
      <div class="center" style="max-width: 460px">
        <div class="empty-icon" style="margin: 0 auto; width: 72px; height: 72px; border-radius: 22px">
          <app-icon name="alert" [size]="32" />
        </div>
        <h1 class="mt-4" style="font-size: 46px; letter-spacing: -0.04em">404</h1>
        <h2 class="mt-1">Page introuvable</h2>
        <p class="muted mt-2">La page que vous cherchez a peut-être été déplacée ou n'existe pas.</p>
        <div class="flex mt-4" style="justify-content: center; gap: 10px">
          <a routerLink="/" class="btn btn-primary"><app-icon name="arrow-left" [size]="16" /> Retour à l'accueil</a>
        </div>
      </div>
    </div>
  `
})
export class NotFoundPage {}

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink, IconComponent],
  template: `
    <div class="auth-panel" style="min-height: 100vh; background: var(--bg)">
      <div class="center" style="max-width: 480px">
        <div class="empty-icon" style="margin: 0 auto; width: 72px; height: 72px; border-radius: 22px; background: var(--danger-soft); color: #b91c1c">
          <app-icon name="lock" [size]="30" />
        </div>
        <h1 class="mt-4" style="font-size: 42px; letter-spacing: -0.04em">403</h1>
        <h2 class="mt-1">Accès refusé</h2>
        <p class="muted mt-2">
          Votre rôle ({{ auth.user()?.role || 'visiteur' }}) ne permet pas d'accéder à cette section.
          Contactez un administrateur si vous pensez qu'il s'agit d'une erreur.
        </p>
        <div class="flex mt-4" style="justify-content: center; gap: 10px">
          <a [routerLink]="auth.homeRoute()" class="btn btn-primary"><app-icon name="dashboard" [size]="16" /> Mon espace</a>
          <a routerLink="/login" class="btn btn-ghost">Changer de compte</a>
        </div>
      </div>
    </div>
  `
})
export class ForbiddenPage {
  readonly auth = inject(AuthService);
}
