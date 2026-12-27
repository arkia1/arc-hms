export const ROLES = ['client', 'staff', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'rejected',
  'cancelled',
  'completed',
  'no_show',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** A booking in one of these states keeps its slot. */
export const ACTIVE_STATUSES = ['pending', 'confirmed'] as const satisfies AppointmentStatus[];

export const ANNOUNCEMENT_STATUSES = ['draft', 'published', 'archived'] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

export const INQUIRY_STATUSES = ['open', 'answered'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const SLOT_MINUTES = 30;
export const NOTE_MAX_LENGTH = 500;
export const REASON_MAX_LENGTH = 500;
export const MESSAGE_MAX_LENGTH = 2000;
export const REPLY_MAX_LENGTH = 4000;
export const PASSWORD_MIN_LENGTH = 8;
export const INQUIRIES_PER_HOUR = 5;
export const MAX_GENERATE_DAYS = 62;
