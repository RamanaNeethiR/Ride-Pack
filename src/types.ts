export type VehicleType = 'bike' | 'car' | 'suv';

export type VehicleStatus = 'moving' | 'stopped' | 'fuel' | 'break' | 'alert';

export type ScreenId = 'map' | 'stops' | 'expenses' | 'crew' | 'setup';

export type SheetSnap = 'peek' | 'half' | 'full';

export type StopCategory = 'petrol' | 'rest' | 'place' | 'hotel';

export type ExpenseCategory = 'fuel' | 'food' | 'hotel' | 'toll' | 'other';

export type SplitType = 'equal' | 'custom' | 'vehicle';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteStopTemplate {
  id: string;
  name: string;
  category: StopCategory;
  rating: number;
  reviewCount: number;
  distanceAlongKm: number; // from route start
  detourMinutes: number;
  location: LatLng;
  maxGroupSize: number; // relevant especially for hotels/rest areas
  priceLabel?: string; // e.g., "₹2,800/night" or "₹102/L"
  openHours: string;
  highlights: string[];
  accentFrom: string;
  accentTo: string;
  tagline: string;
  recommended?: boolean;
}

export interface RouteTemplate {
  id: string;
  name: string;
  startName: string;
  endName: string;
  startShort: string;
  endShort: string;
  totalDistanceKm: number;
  estimatedMinutes: number;
  highway: string;
  elevationNote: string;
  coordinates: LatLng[];
  stops: RouteStopTemplate[];
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  avatarInitials: string;
  avatarColor: string;
  avatarPhoto?: string; // optional base64 resized photo
  avatarEmoji?: string; // optional emoji avatar
  role: 'driver' | 'rider' | 'passenger' | 'host';
  vehicleId: string;
  batteryPct: number;
  lastSyncSecondsAgo: number;
  signalStrength: 'strong' | 'weak' | 'offline';
  isCurrentUser?: boolean;
}

export interface Vehicle {
  id: string;
  name: string; // e.g., "Car 1 – Swift"
  shortLabel: string; // e.g., "Swift"
  plate: string;
  type: VehicleType;
  driverId: string;
  progress: number; // 0 to 1 along route polyline
  speedKmh: number;
  cruiseSpeedKmh: number;
  status: VehicleStatus;
  stopReason?: string;
  stoppedSinceMinutes?: number;
  fuelRangeKm: number;
  fuelPct: number;
  headingDeg: number;
  liveLat?: number;
  liveLng?: number;
  isCurrentUserVehicle?: boolean;
}

export interface ExpenseSplit {
  memberId: string;
  amount: number;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  paidById: string;
  splitType: SplitType;
  splits: ExpenseSplit[];
  vehicleIds?: string[]; // when splitType === 'vehicle'
  createdAt: string; // ISO string
  pendingSync?: boolean;
  note?: string;
  receiptPhoto?: string; // optional resized receipt image
}

export interface SettlementPayment {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  paid: boolean;
  paidAt?: string;
  pendingSync?: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  vehicleLabel: string;
  text: string;
  timestamp: string;
  type: 'chat' | 'ping' | 'system' | 'stop';
  pingIcon?: 'fuel' | 'break' | 'flat' | 'regroup' | 'ok';
  pendingSync?: boolean;
}

export interface TimelineEvent {
  id: string;
  timeLabel: string;
  title: string;
  subtitle: string;
  kind: 'start' | 'waypoint' | 'alert' | 'fuel' | 'info' | 'destination';
}

export interface UserProfile {
  name: string;
  authMethod: 'gmail' | 'phone';
  verified: boolean;
  phone?: string;
  email?: string;
  avatarPhoto?: string;
  avatarEmoji?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  defaultVehicleType: VehicleType;
  defaultVehicleName?: string;
  signedInAt: string;
}

export interface TripState {
  tripId: string;
  tripName: string;
  joinCode: string;
  routeId: string;
  customRoute?: RouteTemplate;
  startPoint: string;
  endPoint: string;
  totalTravelers: number;
  totalVehicles: number;
  selectedVehicleTypes: VehicleType[];
  departureTime: string;
  activeGroupStopId: string | null;
  hasActiveTrip?: boolean;
  vehicles: Vehicle[];
  members: Member[];
  expenses: Expense[];
  settledPayments: SettlementPayment[];
  messages: ChatMessage[];
  timeline: TimelineEvent[];
  lastSyncedAt: string;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

export type ThemeMode = 'light' | 'dark' | 'auto';
