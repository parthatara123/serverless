import { z } from 'zod';

export const createPatientSchema = z.object({
  name: z.string().trim().min(1, 'name is required').max(200),
  address: z.string().trim().min(1, 'address is required').max(300),
  // .default([]) — a patient with no known conditions/allergies yet is valid;
  // omitting the field shouldn't fail validation.
  conditions: z.array(z.string().trim().min(1)).default([]),
  allergies: z.array(z.string().trim().min(1)).default([]),
});

export const updatePatientSchema = createPatientSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'at least one field must be provided' },
);

export const patientIdParamSchema = z.object({
  id: z.string().uuid('patientId must be a valid UUID'),
});

export const addressQuerySchema = z.object({
  address: z.string().trim().min(1, 'address query param is required'),
});

export const conditionQuerySchema = z.object({
  condition: z.string().trim().min(1, 'condition query param is required'),
});

export type CreatePatientDto = z.infer<typeof createPatientSchema>;
export type UpdatePatientDto = z.infer<typeof updatePatientSchema>;
