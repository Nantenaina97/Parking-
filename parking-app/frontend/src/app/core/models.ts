export interface User {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: Role;
  enabled: boolean;
  createdAt: string;
}

export type Role = 'ADMIN' | 'GESTIONNAIRE' | 'CLIENT';

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: User;
}

export type ParkingStatus = 'ACTIF' | 'INACTIF';
export type SpotStatus = 'LIBRE' | 'OCCUPEE' | 'RESERVEE';
export type SpotType = 'STANDARD' | 'VIP' | 'HANDICAP' | 'ELECTRIQUE' | 'MOTO';
export type ReservationStatus = 'EN_ATTENTE' | 'CONFIRMEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE';
export type PaymentStatus = 'EN_ATTENTE' | 'PAYE' | 'REMBOURSE' | 'ANNULE';
export type PaymentMethod = 'ESPECES' | 'MOBILE_MONEY' | 'CARTE_BANCAIRE' | 'VIREMENT';

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Parking {
  id: number;
  name: string;
  address: string;
  city?: string | null;
  capacity: number;
  description?: string | null;
  hourlyRate: number;
  dailyRate?: number | null;
  openingTime?: string | null;
  closingTime?: string | null;
  status: ParkingStatus;
  imageUrl?: string | null;
  spotCount: number;
  freeSpots: number;
  occupiedSpots: number;
  reservedSpots: number;
  occupancyRate: number;
  activeReservations: number;
  revenue: number;
  createdAt: string;
}

export interface ParkingOption {
  id: number;
  name: string;
  city?: string | null;
  capacity: number;
  status: ParkingStatus;
}

export interface ParkingRequest {
  name: string;
  address: string;
  city?: string | null;
  capacity: number;
  description?: string | null;
  hourlyRate: number;
  dailyRate?: number | null;
  openingTime?: string | null;
  closingTime?: string | null;
  status: ParkingStatus;
  imageUrl?: string | null;
}

export interface Spot {
  id: number;
  code: string;
  parkingId: number;
  parkingName: string;
  planId?: number | null;
  planName?: string | null;
  zone?: string | null;
  rowIndex: number;
  columnIndex: number;
  type: SpotType;
  status: SpotStatus;
  hourlyRate?: number | null;
  active: boolean;
}

export interface SpotRequest {
  code: string;
  parkingId: number;
  planId?: number | null;
  zone?: string | null;
  rowIndex: number;
  columnIndex: number;
  type: SpotType;
  hourlyRate?: number | null;
  status?: SpotStatus;
  active: boolean;
}

export interface Plan {
  id: number;
  name: string;
  description?: string | null;
  rows: number;
  columns: number;
  zone?: string | null;
  parkingId?: number | null;
  parkingName?: string | null;
  spotCount: number;
  active: boolean;
  createdAt: string;
}

export interface PlanRequest {
  name: string;
  description?: string | null;
  rows: number;
  columns: number;
  zone?: string | null;
  parkingId?: number | null;
  active: boolean;
}

export interface Reservation {
  id: number;
  reference: string;
  userId: number;
  userName: string;
  userEmail: string;
  parkingId: number;
  parkingName: string;
  spotId: number;
  spotCode: string;
  plateNumber: string;
  startTime: string;
  endTime: string;
  arrivalTime: string;
  departureTime: string;
  status: ReservationStatus;
  amount: number;
  notes?: string | null;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  createdAt: string;
  paymentStatus?: PaymentStatus | null;
  paymentMethod?: PaymentMethod | null;
}

export interface ReservationRequest {
  parkingId: number;
  spotId: number;
  plateNumber: string;
  startTime: string;
  endTime: string;
  notes?: string | null;
  userId?: number | null;
}

export interface Payment {
  id: number;
  reference: string;
  reservationId: number;
  reservationReference: string;
  parkingName: string;
  userName: string;
  plateNumber: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionRef?: string | null;
  validatedBy?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export interface ChartPoint {
  label: string;
  value: number;
}

export interface ParkingStat {
  id: number;
  name: string;
  city?: string | null;
  totalSpots: number;
  freeSpots: number;
  occupiedSpots: number;
  reservedSpots: number;
  occupancyRate: number;
  reservations: number;
  revenue: number;
}

export interface Activity {
  id: number;
  actor: string;
  type: string;
  title: string;
  description?: string | null;
  createdAt: string;
}

export interface DashboardStats {
  totalParkings: number;
  totalSpots: number;
  freeSpots: number;
  occupiedSpots: number;
  reservedSpots: number;
  activeReservations: number;
  totalReservations: number;
  totalUsers: number;
  totalClients: number;
  totalRevenue: number;
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  occupancyRate: number;
  revenueSeries: ChartPoint[];
  reservationSeries: ChartPoint[];
  parkingStats: ParkingStat[];
  latestReservations: Reservation[];
  activities: Activity[];
}

export interface FinanceSummary {
  totalRevenue: number;
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  pendingAmount: number;
  paidCount: number;
  pendingCount: number;
  refundedCount: number;
  revenueSeries: ChartPoint[];
  revenueByParking: { parkingId: number; parkingName: string; revenue: number; payments: number }[];
}

export interface ApiMessage {
  message: string;
}
