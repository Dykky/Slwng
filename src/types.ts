export type StaffRole = 'admin' | 'petugas';
export type MemberStatus = 'pending' | 'active' | 'rejected' | 'suspended';
export type ReviewStatus = Exclude<MemberStatus, 'pending'>;
export type AttendanceMethod = 'manual' | 'scan' | 'correction';

export interface Profile {
  id: string;
  full_name: string;
  role: StaffRole;
  is_active: boolean;
}

export interface EventSummary {
  id: string;
  title: string;
  location_name: string;
  starts_at: string;
  ends_at: string;
}

export interface EventDetail extends EventSummary {
  latitude: number;
  longitude: number;
  radius_m: number;
  geo_required: boolean;
}

export interface NewEvent {
  title: string;
  location_name: string;
  latitude: number;
  longitude: number;
  radius_m: number;
  geo_required: boolean;
  starts_at: string;
  ends_at: string;
}

export interface Member {
  id: string;
  member_no: string | null;
  full_name: string;
  phone: string;
  birth_place: string | null;
  birth_date: string | null;
  photo_path: string;
  status_reason: string | null;
  created_at: string;
}

export interface RosterRow {
  member_id: string;
  member_no: string | null;
  full_name: string;
  photo_path: string;
  present: boolean;
  recorded_at: string | null;
  recorded_by_name: string | null;
  distance_m: number | null;
  method: AttendanceMethod | null;
}

export interface AuditLog {
  id: number;
  at: string;
  actor: string | null;
  action: string;
  table_name: string;
  record_id: string | null;
  old_data: unknown;
  new_data: unknown;
  reason: string | null;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracy: number;
}

export interface RegisterInput {
  fullName: string;
  phone: string;
  birthPlace: string;
  birthDate: string;
  photo: string;
  turnstileToken: string;
}

export interface MemberAdminInfo {
  email: string;
  isAdmin: boolean;
  isActive: boolean;
}
