import { v4 as uuidv4 } from 'uuid';
import { patientRepository, PatientRepository } from '../repositories/patient.repository';
import { CreatePatientInput, Patient, UpdatePatientInput } from '../models/patient';
import { NotFoundError } from '../utils/errors';

export class PatientService {
  constructor(private readonly repo: PatientRepository = patientRepository) {}

  createPatient(input: CreatePatientInput): Promise<Patient> {
    const patientId = uuidv4();
    return this.repo.create(patientId, input);
  }

  async getPatient(patientId: string): Promise<Patient> {
    const patient = await this.repo.findById(patientId);
    if (!patient) throw new NotFoundError(`Patient ${patientId} not found`);
    return patient;
  }

  updatePatient(patientId: string, updates: UpdatePatientInput): Promise<Patient> {
    return this.repo.update(patientId, updates);
  }

  deletePatient(patientId: string): Promise<void> {
    return this.repo.delete(patientId);
  }

  findByAddress(address: string): Promise<Patient[]> {
    return this.repo.findByAddress(address);
  }

  findByCondition(condition: string): Promise<Array<Pick<Patient, 'patientId' | 'name' | 'address'>>> {
    return this.repo.findByCondition(condition);
  }
}

export const patientService = new PatientService();
