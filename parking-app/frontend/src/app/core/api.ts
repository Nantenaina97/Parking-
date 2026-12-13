import { HttpErrorResponse, HttpParams } from '@angular/common/http';

export const API_URL = 'http://localhost:8081/api';

/** Construit des paramètres de requête en ignorant les valeurs vides. */
export function httpParams(values: Record<string, unknown>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined || value === '') continue;
    params = params.set(key, String(value));
  }
  return params;
}

/** Extrait un message lisible depuis une erreur HTTP du backend. */
export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'Impossible de joindre le serveur. Vérifiez que le backend est démarré sur le port 8080.';
    }
    const body = error.error;
    if (body && typeof body === 'object' && typeof body.message === 'string') {
      if (body.errors && typeof body.errors === 'object') {
        const details = Object.values(body.errors as Record<string, string>);
        if (details.length) {
          return `${body.message} ${details.join(' ')}`;
        }
      }
      return body.message;
    }
    if (typeof body === 'string' && body.trim().length > 0 && body.length < 300) {
      return body;
    }
    if (error.status === 401) {
      return 'Session expirée ou identifiants invalides.';
    }
    if (error.status === 403) {
      return "Accès refusé : vous n'avez pas les permissions nécessaires.";
    }
    if (error.status === 404) {
      return 'Ressource introuvable.';
    }
    return `Une erreur est survenue (code ${error.status}).`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Une erreur inattendue est survenue.';
}

/** Formate un montant en Ariary. */
export function money(value: number | null | undefined, compact = false): string {
  const amount = Number(value ?? 0);
  if (compact && Math.abs(amount) >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1)} M Ar`;
  }
  if (compact && Math.abs(amount) >= 1_000) {
    return `${Math.round(amount / 1_000)} k Ar`;
  }
  return `${new Intl.NumberFormat('fr-MG', { maximumFractionDigits: 0 }).format(amount)} Ar`;
}

export function numberFormat(value: number | null | undefined): string {
  return new Intl.NumberFormat('fr-MG').format(Number(value ?? 0));
}

export function percent(value: number | null | undefined): string {
  return `${Number(value ?? 0).toFixed(0)} %`;
}

/** Convertit une date ISO en libellé court. */
export function dateLabel(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function dateTimeLabel(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function timeAgo(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value).getTime();
  if (Number.isNaN(date)) return '—';
  const diff = Math.floor((Date.now() - date) / 1000);
  if (diff < 60) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  if (diff < 604800) return `il y a ${Math.floor(diff / 86400)} j`;
  return dateLabel(value);
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

/** Date locale au format attendu par les inputs datetime-local. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const STATUS_LABELS: Record<string, string> = {
  LIBRE: 'Libre',
  OCCUPEE: 'Occupée',
  RESERVEE: 'Réservée',
  EN_ATTENTE: 'En attente',
  CONFIRMEE: 'Confirmée',
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
  PAYE: 'Payé',
  REMBOURSE: 'Remboursé',
  ANNULE: 'Annulé',
  ACTIF: 'Actif',
  INACTIF: 'Inactif',
  ESPECES: 'Espèces',
  MOBILE_MONEY: 'Mobile Money',
  CARTE_BANCAIRE: 'Carte bancaire',
  VIREMENT: 'Virement',
  STANDARD: 'Standard',
  VIP: 'VIP',
  HANDICAP: 'Handicap',
  ELECTRIQUE: 'Électrique',
  MOTO: 'Moto',
  ADMIN: 'Administrateur',
  GESTIONNAIRE: 'Gestionnaire',
  CLIENT: 'Client'
};

export function statusLabel(status: string | null | undefined): string {
  if (!status) return '—';
  return STATUS_LABELS[status] ?? status;
}

export function statusClass(status: string | null | undefined): string {
  if (!status) return 'badge-neutral';
  return `badge-${status.toLowerCase()}`;
}
