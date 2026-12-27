import type { AnnouncementStatus, AppointmentStatus, InquiryStatus, Role } from './constants.js';

/** All timestamps are ISO 8601 strings in UTC. Dates are YYYY-MM-DD in the clinic's time zone. */

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Health {
  status: 'ok';
  database: 'ok';
}

export interface OpeningHours {
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
  isClosed: boolean;
  /** HH:MM in the clinic's time zone */
  opensAt: string | null;
  closesAt: string | null;
}

export interface BookingRules {
  minLeadHours: number;
  maxAdvanceDays: number;
  maxActiveBookings: number;
  cancelWindowHours: number;
}

export interface Clinic extends BookingRules {
  name: string;
  tagline: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  timezone: string;
  openingHours: OpeningHours[];
}

export interface ClinicService {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
}

export interface FreeSlot {
  id: string;
  startsAt: string;
  endsAt: string;
}

export interface Slot extends FreeSlot {
  isBlocked: boolean;
  /** The pending or confirmed booking that holds this slot, if there is one. */
  booking: { appointmentId: string; clientName: string; status: AppointmentStatus } | null;
}

export interface GenerateSlotsResult {
  created: number;
  skipped: number;
}

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
}

export interface Appointment {
  id: string;
  status: AppointmentStatus;
  startsAt: string;
  endsAt: string;
  service: { id: string; name: string };
  note: string | null;
  statusReason: string | null;
  createdAt: string;
  /** Client only: true while online cancellation is still possible. */
  canCancel: boolean;
  /** Staff only. */
  client?: { id: string; fullName: string; email: string; phone: string | null };
}

export interface AppointmentEvent {
  fromStatus: AppointmentStatus | null;
  toStatus: AppointmentStatus;
  reason: string | null;
  createdAt: string;
}

export interface AppointmentDetail extends Appointment {
  history: AppointmentEvent[];
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  status: AnnouncementStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InquiryReceipt {
  reference: string;
}

export interface Inquiry {
  id: string;
  reference: string;
  name: string;
  email: string;
  message: string;
  status: InquiryStatus;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface Dashboard {
  today: Appointment[];
  pending: Appointment[];
  pendingCount: number;
  openInquiries: Inquiry[];
  openInquiryCount: number;
}
