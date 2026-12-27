import { z } from 'zod';
import {
  MESSAGE_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  REASON_MAX_LENGTH,
  REPLY_MAX_LENGTH,
} from './constants.js';

/**
 * Form validation for the web app. The API checks everything again with its own DTO classes;
 * these schemas exist so people see mistakes before they submit.
 */

const required = (label: string, max: number) =>
  z.string().trim().min(1, `Enter ${label}.`).max(max, `Use at most ${max} characters.`);

const email = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .pipe(z.email('Enter an email address like name@example.com.'));

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(72, 'Use at most 72 characters.');

const phone = z
  .string()
  .trim()
  .max(30, 'Use at most 30 characters.')
  .regex(/^[+()\d\s-]*$/, 'Use only digits, spaces and + ( ) -.');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

export const registerSchema = z.object({
  fullName: required('your full name', 120),
  email,
  phone,
  password: newPassword,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password: newPassword, repeat: z.string() })
  .refine((v) => v.password === v.repeat, {
    path: ['repeat'],
    message: 'The two passwords are different.',
  });

export const profileSchema = z.object({ fullName: required('your full name', 120), phone });

export const bookingSchema = z.object({
  note: z.string().trim().max(NOTE_MAX_LENGTH, `Use at most ${NOTE_MAX_LENGTH} characters.`),
});

export const reasonSchema = z.object({ reason: required('a reason', REASON_MAX_LENGTH) });

export const inquirySchema = z.object({
  name: required('your name', 120),
  email,
  message: required('your question', MESSAGE_MAX_LENGTH),
});

export const replySchema = z.object({ reply: required('a reply', REPLY_MAX_LENGTH) });

export const announcementSchema = z.object({
  title: required('a title', 160),
  body: required('some text', 10_000),
});

export const serviceSchema = z.object({
  name: required('a name', 120),
  description: z.string().trim().max(1000, 'Use at most 1000 characters.'),
});

/** Reads a number from a text field. An empty field is an error, not 0. */
const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, 'Enter a whole number.')
    .transform(Number)
    .pipe(z.number().min(min, `Enter ${min} or more.`).max(max, `Enter ${max} or less.`));

export const clinicSchema = z.object({
  name: required('the clinic name', 120),
  tagline: z.string().trim().max(200, 'Use at most 200 characters.'),
  description: z.string().trim().max(2000, 'Use at most 2000 characters.'),
  phone,
  email: z.union([z.literal(''), email]),
  address: z.string().trim().max(300, 'Use at most 300 characters.'),
});

export const bookingRulesSchema = z.object({
  minLeadHours: wholeNumber(0, 168),
  maxAdvanceDays: wholeNumber(1, 365),
  maxActiveBookings: wholeNumber(1, 20),
  cancelWindowHours: wholeNumber(0, 168),
});
