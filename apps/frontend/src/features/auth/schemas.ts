import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .max(128, 'At most 128 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ]{7,20}$/, 'Enter a valid phone number, e.g. +220 700 0000')
  .optional()
  .or(z.literal(''));

export const seekerRegisterSchema = z
  .object({
    firstName: z.string().trim().min(1, 'Required').max(80),
    lastName: z.string().trim().min(1, 'Required').max(80),
    email: z.string().trim().email('Enter a valid email address'),
    phone,
    password: passwordSchema,
    confirmPassword: z.string(),
    terms: z.literal(true, { message: 'You must accept the terms to continue' }),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

export const employerRegisterSchema = z
  .object({
    companyName: z.string().trim().min(2, 'Required').max(160),
    industry: z.string().trim().max(120).optional(),
    region: z.string().optional(),
    registrationNumber: z.string().trim().max(80).optional(),
    firstName: z.string().trim().min(1, 'Required').max(80),
    lastName: z.string().trim().min(1, 'Required').max(80),
    email: z.string().trim().email('Enter a valid email address'),
    phone,
    password: passwordSchema,
    confirmPassword: z.string(),
    terms: z.literal(true, { message: 'You must accept the terms to continue' }),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
