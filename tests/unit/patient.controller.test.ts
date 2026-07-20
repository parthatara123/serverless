import request from 'supertest';

jest.mock('../../src/services/patient.service', () => ({
  patientService: {
    createPatient: jest.fn(),
    getPatient: jest.fn(),
    updatePatient: jest.fn(),
    deletePatient: jest.fn(),
    findByAddress: jest.fn(),
    findByCondition: jest.fn(),
  },
}));

jest.mock('../../src/services/search.service', () => ({
  searchService: {
    searchByCondition: jest.fn(),
  },
}));

jest.mock('aws-jwt-verify', () => ({
  CognitoJwtVerifier: {
    create: () => ({
      verify: (token: string) => {
        if (token === 'valid-token') return Promise.resolve({ sub: 'user-1', username: 'user-1' });
        return Promise.reject(new Error('invalid token'));
      },
    }),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { createApp } = require('../../src/app');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { patientService } = require('../../src/services/patient.service');

const app = createApp();

const samplePatient = {
  patientId: '11111111-1111-1111-1111-111111111111',
  name: 'John Doe',
  address: '123 Main St',
  conditions: ['diabetes'],
  allergies: ['penicillin'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('Patient routes', () => {
  it('GET /patients/:id returns 200 with the patient (no auth required)', async () => {
    patientService.getPatient.mockResolvedValue(samplePatient);

    const res = await request(app).get(`/patients/${samplePatient.patientId}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(samplePatient);
  });

  it('POST /patients without a bearer token returns 401', async () => {
    const res = await request(app).post('/patients').send({
      name: 'John Doe',
      address: '123 Main St',
      conditions: [],
      allergies: [],
    });

    expect(res.status).toBe(401);
    expect(patientService.createPatient).not.toHaveBeenCalled();
  });

  it('POST /patients with an invalid token returns 401', async () => {
    const res = await request(app)
      .post('/patients')
      .set('Authorization', 'Bearer garbage')
      .send({ name: 'John Doe', address: '123 Main St' });

    expect(res.status).toBe(401);
  });

  it('POST /patients with a valid token and body creates a patient', async () => {
    patientService.createPatient.mockResolvedValue(samplePatient);

    const res = await request(app)
      .post('/patients')
      .set('Authorization', 'Bearer valid-token')
      .send({ name: 'John Doe', address: '123 Main St', conditions: ['diabetes'], allergies: ['penicillin'] });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual(samplePatient);
    expect(patientService.createPatient).toHaveBeenCalledWith({
      name: 'John Doe',
      address: '123 Main St',
      conditions: ['diabetes'],
      allergies: ['penicillin'],
    });
  });

  it('POST /patients with an invalid body returns 400', async () => {
    const res = await request(app)
      .post('/patients')
      .set('Authorization', 'Bearer valid-token')
      .send({ address: '123 Main St' });

    expect(res.status).toBe(400);
  });

  it('GET /patients/query/address?address=X returns matching patients', async () => {
    patientService.findByAddress.mockResolvedValue([samplePatient]);

    const res = await request(app).get('/patients/query/address').query({ address: '123 Main St' });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([samplePatient]);
  });

  it('DELETE /patients/:id with a valid token deletes the patient', async () => {
    patientService.deletePatient.mockResolvedValue(undefined);

    const res = await request(app)
      .delete(`/patients/${samplePatient.patientId}`)
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(patientService.deletePatient).toHaveBeenCalledWith(samplePatient.patientId);
  });

  it('unknown route returns 404', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
  });
});
