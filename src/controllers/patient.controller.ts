import { Request, Response } from 'express';
import { patientService } from '../services/patient.service';
import { searchService } from '../services/search.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import {
  addressQuerySchema,
  conditionQuerySchema,
  createPatientSchema,
  patientIdParamSchema,
  updatePatientSchema,
} from '../validators/patient.validator';

export const createPatient = asyncHandler(async (req: Request, res: Response) => {
  const input = createPatientSchema.parse(req.body);
  const patient = await patientService.createPatient(input);
  return sendSuccess(res, patient, 201);
});

export const getPatient = asyncHandler(async (req: Request, res: Response) => {
  const { id } = patientIdParamSchema.parse(req.params);
  const patient = await patientService.getPatient(id);
  return sendSuccess(res, patient);
});

export const updatePatient = asyncHandler(async (req: Request, res: Response) => {
  const { id } = patientIdParamSchema.parse(req.params);
  const updates = updatePatientSchema.parse(req.body);
  const patient = await patientService.updatePatient(id, updates);
  return sendSuccess(res, patient);
});

export const deletePatient = asyncHandler(async (req: Request, res: Response) => {
  const { id } = patientIdParamSchema.parse(req.params);
  await patientService.deletePatient(id);
  return sendSuccess(res, { patientId: id, deleted: true });
});

export const findPatientsByAddress = asyncHandler(async (req: Request, res: Response) => {
  const { address } = addressQuerySchema.parse(req.query);
  const patients = await patientService.findByAddress(address);
  return sendSuccess(res, patients);
});

export const findPatientsByCondition = asyncHandler(async (req: Request, res: Response) => {
  const { condition } = conditionQuerySchema.parse(req.query);
  const patients = await patientService.findByCondition(condition);
  return sendSuccess(res, patients);
});

export const searchPatientsByCondition = asyncHandler(async (req: Request, res: Response) => {
  const { condition } = conditionQuerySchema.parse(req.query);
  const results = await searchService.searchByCondition(condition);
  return sendSuccess(res, results);
});
