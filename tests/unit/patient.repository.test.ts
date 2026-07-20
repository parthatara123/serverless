import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, GetCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { PatientRepository } from '../../src/repositories/patient.repository';
import { NotFoundError } from '../../src/utils/errors';

const ddbMock = mockClient(DynamoDBDocumentClient);

describe('PatientRepository', () => {
  beforeEach(() => {
    ddbMock.reset();
  });

  const repo = new PatientRepository();

  it('create() writes a METADATA item plus one condition item per condition via a transaction', async () => {
    ddbMock.on(TransactWriteCommand).resolves({});

    const patient = await repo.create('11111111-1111-1111-1111-111111111111', {
      name: 'John Doe',
      address: '123 Main St',
      conditions: ['Diabetes', 'Hypertension'],
      allergies: ['Penicillin'],
    });

    expect(patient.patientId).toBe('11111111-1111-1111-1111-111111111111');
    const call = ddbMock.commandCalls(TransactWriteCommand)[0];
    const items = call.args[0].input.TransactItems!;
    expect(items).toHaveLength(3); // 1 metadata + 2 conditions
    expect(items[0].Put!.Item!.SK).toBe('METADATA');
    expect(items[1].Put!.Item!.PK).toBe('CONDITION#diabetes');
    expect(items[2].Put!.Item!.PK).toBe('CONDITION#hypertension');
  });

  it('findById() returns null when the item does not exist', async () => {
    ddbMock.on(GetCommand).resolves({ Item: undefined });
    await expect(repo.findById('missing')).resolves.toBeNull();
  });

  it('findById() maps the DynamoDB item back to a Patient', async () => {
    ddbMock.on(GetCommand).resolves({
      Item: {
        PK: 'PATIENT#1',
        SK: 'METADATA',
        GSI1PK: 'ADDRESS#123 main st',
        GSI1SK: 'PATIENT#1',
        patientId: '1',
        name: 'John Doe',
        address: '123 Main St',
        conditions: ['diabetes'],
        allergies: [],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    });

    const patient = await repo.findById('1');
    expect(patient?.name).toBe('John Doe');
    expect(patient?.conditions).toEqual(['diabetes']);
  });

  it('delete() throws NotFoundError when the patient does not exist', async () => {
    ddbMock.on(GetCommand).resolves({ Item: undefined });
    await expect(repo.delete('missing')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('findByAddress() queries the AddressIndex GSI', async () => {
    ddbMock.on(QueryCommand).resolves({
      Items: [
        {
          patientId: '1',
          name: 'John Doe',
          address: '123 Main St',
          conditions: [],
          allergies: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });

    const results = await repo.findByAddress('123 Main St');
    expect(results).toHaveLength(1);
    const call = ddbMock.commandCalls(QueryCommand)[0];
    expect(call.args[0].input.IndexName).toBe('AddressIndex');
  });

  it('findByCondition() queries the base table by CONDITION# partition key', async () => {
    ddbMock.on(QueryCommand).resolves({
      Items: [{ PK: 'CONDITION#diabetes', SK: 'PATIENT#1', patientId: '1', name: 'John Doe', address: '123 Main St' }],
    });

    const results = await repo.findByCondition('Diabetes');
    expect(results).toEqual([{ patientId: '1', name: 'John Doe', address: '123 Main St' }]);
    const call = ddbMock.commandCalls(QueryCommand)[0];
    expect(call.args[0].input.ExpressionAttributeValues).toEqual({ ':pk': 'CONDITION#diabetes' });
  });
});
