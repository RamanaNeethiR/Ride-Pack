export type VehicleType = 'bike' | 'car' | 'suv';

export type VehicleStatus = 'moving' | 'stopped' | 'fuel' | 'break' | 'alert';

export type ScreenId =
  | 'ride'
  | 'discover'
  | 'social'
  | 'messages'
  | 'profile'
  | 'map'
  | 'stops'
  | 'expenses'
  | 'crew'
  | 'setup';

export type RoomPrivacy = 'private' | 'public';

export type ActiveRidePhase = 'hub' | 'create' | 'join' | 'waiting' | 'live' | 'ended';

export type DrivingAvatarStyle = 'sportbike' | 'cruiser' | 'adventure' | 'car' | 'suv' | 'helmet';

export interface TurnStep {
  instruction: string;
  distanceM: number;
  maneuverType: string;
  modifier?: string;
}

export interface WeatherInfo {
  tempC: number;
  condition: string;
  rainChancePct: number;
  windKmh: number;
  isRainy: boolean;
  icon: 'sun' | 'cloud' | 'rain' | 'storm';
}

export interface SharedPin {
  id: string;
  kind: 'fuel' | 'food' | 'photo';
  label: string;
  lat: number;
  lng: number;
  addedBy: string;
  createdAt: string;
}

export interface HazardAlert {
  id: string;
  kind: 'pothole' | 'accident' | 'police' | 'rain' | 'rail' | 'speed';
  label: string;
  reportedBy: string;
  lat?: number;
  lng?: number;
  createdAt: string;
}

export interface PublicRide {
  id: string;
  code: string;
  name: string;
  leaderName: string;
  leaderUsername: string;
  startName: string;
  endName: string;
  lat: number;
  lng: number;
  distanceKm: number;
  riderCount: number;
  maxRiders: number;
  when: 'today' | 'tomorrow' | 'weekend';
  timeLabel: string;
  tags: string[];
}

export interface RidingClub {
  id: string;
  name: string;
  city: string;
  memberCount: number;
  weeklyRideDay: string;
  reminderEnabled: boolean;
  joined: boolean;
  description: string;
  accent: string;
  lastMessage: string;
}

export interface SocialPost {
  id: string;
  authorName: string;
  authorUsername: string;
  authorEmoji: string;
  createdAt: string;
  text: string;
  routeTag?: string;
  distanceKm?: number;
  likes: number;
  likedByMe?: boolean;
  comments: number;
  accentFrom: string;
  accentTo: string;
}

export interface RideHistoryItem {
  id: string;
  rideName: string;
  routeLabel: string;
  dateLabel: string;
  durationLabel: string;
  distanceKm: number;
  topSpeedKmh: number;
  riderCount: number;
}

export interface RideUtilities {
  trafficEnabled: boolean;
  weatherEnabled: boolean;
  voiceNavEnabled: boolean;
  roadAlertsEnabled: boolean;
  batterySaver: boolean;
  autoReconnect: boolean;
}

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
  username?: string;
  authMethod: 'gmail' | 'phone';
  verified: boolean;
  phone?: string;
  email?: string;
  avatarPhoto?: string;
  avatarEmoji?: string;
  drivingAvatar?: DrivingAvatarStyle;
  bio?: string;
  joinedDate?: string;
  ridesHosted?: number;
  rating?: number;
  kmTracked?: number;
  qualifyingRides?: number;
  followersCount?: number;
  followingCount?: number;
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
