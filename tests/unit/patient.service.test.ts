import { PatientService } from '../../src/services/patient.service';
import { PatientRepository } from '../../src/repositories/patient.repository';
import { NotFoundError } from '../../src/utils/errors';
import { Patient } from '../../src/models/patient';

function makeRepoMock(): jest.Mocked<PatientRepository> {
  return {
    create: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findByAddress: jest.fn(),
    findByCondition: jest.fn(),
  } as unknown as jest.Mocked<PatientRepository>;
}

const samplePatient: Patient = {
  patientId: '11111111-1111-1111-1111-111111111111',
  name: 'John Doe',
  address: '123 Main St',
  conditions: ['diabetes'],
  allergies: ['penicillin'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('PatientService', () => {
  it('createPatient generates a UUID and delegates to the repository', async () => {
    const repo = makeRepoMock();
    repo.create.mockResolvedValue(samplePatient);
    const service = new PatientService(repo);

    const result = await service.createPatient({
      name: 'John Doe',
      address: '123 Main St',
      conditions: ['diabetes'],
      allergies: ['penicillin'],
    });

    expect(repo.create).toHaveBeenCalledTimes(1);
    const [generatedId, input] = repo.create.mock.calls[0];
    expect(generatedId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(input.name).toBe('John Doe');
    expect(result).toEqual(samplePatient);
  });

  it('getPatient throws NotFoundError when the repository returns null', async () => {
    const repo = makeRepoMock();
    repo.findById.mockResolvedValue(null);
    const service = new PatientService(repo);

    await expect(service.getPatient('missing-id')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('getPatient returns the patient when found', async () => {
    const repo = makeRepoMock();
    repo.findById.mockResolvedValue(samplePatient);
    const service = new PatientService(repo);

    await expect(service.getPatient(samplePatient.patientId)).resolves.toEqual(samplePatient);
  });

  it('updatePatient delegates to the repository with the given updates', async () => {
    const repo = makeRepoMock();
    const updated = { ...samplePatient, name: 'Jane Doe' };
    repo.update.mockResolvedValue(updated);
    const service = new PatientService(repo);

    const result = await service.updatePatient(samplePatient.patientId, { name: 'Jane Doe' });

    expect(repo.update).toHaveBeenCalledWith(samplePatient.patientId, { name: 'Jane Doe' });
    expect(result.name).toBe('Jane Doe');
  });

  it('deletePatient delegates to the repository', async () => {
    const repo = makeRepoMock();
    repo.delete.mockResolvedValue(undefined);
    const service = new PatientService(repo);

    await service.deletePatient(samplePatient.patientId);

    expect(repo.delete).toHaveBeenCalledWith(samplePatient.patientId);
  });

  it('findByAddress delegates to the repository', async () => {
    const repo = makeRepoMock();
    repo.findByAddress.mockResolvedValue([samplePatient]);
    const service = new PatientService(repo);

    await expect(service.findByAddress('123 Main St')).resolves.toEqual([samplePatient]);
    expect(repo.findByAddress).toHaveBeenCalledWith('123 Main St');
  });

  it('findByCondition delegates to the repository', async () => {
    const repo = makeRepoMock();
    const denormalized = [{ patientId: samplePatient.patientId, name: samplePatient.name, address: samplePatient.address }];
    repo.findByCondition.mockResolvedValue(denormalized);
    const service = new PatientService(repo);

    await expect(service.findByCondition('diabetes')).resolves.toEqual(denormalized);
  });
});
