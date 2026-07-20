import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { dynamoClient } from "../config/dynamoClient";
import { config } from "../config/env";
import { logger } from "../utils/logger";
import { NotFoundError } from "../utils/errors";
import {
  ConditionMapItem,
  CreatePatientInput,
  Patient,
  PatientMetadataItem,
  UpdatePatientInput,
} from "../models/patient";

const client = dynamoClient;

const TABLE = config.patientsTable;

const patientPK = (id: string) => `PATIENT#${id}`;
// Lowercased/trimmed so "Diabetes" and "diabetes" (or padded input) land on the same
// partition key — exact-match lookups shouldn't be case-sensitive.
const conditionPK = (condition: string) =>
  `CONDITION#${condition.trim().toLowerCase()}`;
const addressPK = (address: string) =>
  `ADDRESS#${address.trim().toLowerCase()}`;

function toDomain(item: PatientMetadataItem): Patient {
  return {
    patientId: item.patientId,
    name: item.name,
    address: item.address,
    conditions: item.conditions,
    allergies: item.allergies,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function toMetadataItem(patient: Patient): PatientMetadataItem {
  return {
    PK: patientPK(patient.patientId),
    SK: "METADATA",
    GSI1PK: addressPK(patient.address),
    GSI1SK: patientPK(patient.patientId),
    ...patient,
  };
}

function toConditionItems(patient: Patient): ConditionMapItem[] {
  return patient.conditions.map((condition) => ({
    PK: conditionPK(condition),
    SK: patientPK(patient.patientId),
    patientId: patient.patientId,
    name: patient.name,
    address: patient.address,
  }));
}

export class PatientRepository {
  //   {
  //   "PK": "PATIENT#123",
  //   "SK": "METADATA",
  //   "patientId": "123",
  //   "name": "Alice Jones",
  //   "address": "742 Evergreen Terrace",
  //   "conditions": ["Diabetes", "Hypertension"],
  //   "allergies": ["Peanuts"],
  //   "createdAt": "2026-07-01T12:00:00.000Z",
  //   "updatedAt": "2026-07-10T09:00:00.000Z",
  //   "GSI1PK": "ADDRESS#742%20evergreen%20terrace",
  //   "GSI1SK": "PATIENT#123"
  // }
  async create(patientId: string, input: CreatePatientInput): Promise<Patient> {
    const now = new Date().toISOString();
    const patient: Patient = {
      patientId,
      createdAt: now,
      updatedAt: now,
      ...input,
    };

    const transactItems = [
      { Put: { TableName: TABLE, Item: toMetadataItem(patient) } },
      ...toConditionItems(patient).map((item) => ({
        Put: { TableName: TABLE, Item: item },
      })),
    ];

    await client.send(
      new TransactWriteCommand({ TransactItems: transactItems }),
    );
    logger.info({ patientId }, "patient created");
    return patient;
  }

  async findById(patientId: string): Promise<Patient | null> {
    const result = await client.send(
      new GetCommand({
        TableName: TABLE,
        Key: { PK: patientPK(patientId), SK: "METADATA" },
      }),
    );
    if (!result.Item) return null;
    return toDomain(result.Item as PatientMetadataItem);
  }

  async update(
    patientId: string,
    updates: UpdatePatientInput,
  ): Promise<Patient> {
    const existing = await this.findById(patientId);
    if (!existing) throw new NotFoundError(`Patient ${patientId} not found`);

    const updated: Patient = {
      ...existing,
      ...updates,
      patientId,
      updatedAt: new Date().toISOString(),
    };

    const oldConditions = new Set(
      existing.conditions.map((c) => c.trim().toLowerCase()),
    );
    const newConditions = new Set(
      updated.conditions.map((c) => c.trim().toLowerCase()),
    );

    const removed = [...oldConditions].filter((c) => !newConditions.has(c));
    const added = [...newConditions].filter((c) => !oldConditions.has(c));

    // One transaction for the metadata overwrite + condition-item deletes/adds so the
    // condition index can never end up partially updated relative to the patient record.
    const transactItems = [
      { Put: { TableName: TABLE, Item: toMetadataItem(updated) } },
      ...removed.map((condition) => ({
        Delete: {
          TableName: TABLE,
          Key: { PK: conditionPK(condition), SK: patientPK(patientId) },
        },
      })),
      ...added.map((condition) => ({
        Put: {
          TableName: TABLE,
          Item: {
            PK: conditionPK(condition),
            SK: patientPK(patientId),
            patientId,
            name: updated.name,
            address: updated.address,
          } as ConditionMapItem,
        },
      })),
    ];

    await client.send(
      new TransactWriteCommand({ TransactItems: transactItems }),
    );
    logger.info({ patientId, removed, added }, "patient updated");
    return updated;
  }

  async delete(patientId: string): Promise<void> {
    const existing = await this.findById(patientId);
    if (!existing) throw new NotFoundError(`Patient ${patientId} not found`);

    const transactItems = [
      {
        Delete: {
          TableName: TABLE,
          Key: { PK: patientPK(patientId), SK: "METADATA" },
        },
      },
      ...existing.conditions.map((condition) => ({
        Delete: {
          TableName: TABLE,
          Key: { PK: conditionPK(condition), SK: patientPK(patientId) },
        },
      })),
    ];

    await client.send(
      new TransactWriteCommand({ TransactItems: transactItems }),
    );
    logger.info({ patientId }, "patient deleted");
  }

  //   {
  //   "PK": "PATIENT#456",
  //   "SK": "METADATA",
  //   "patientId": "456",
  //   "name": "Bob Smith",
  //   "address": "742 Evergreen Terrace",
  //   "conditions": ["Asthma"],
  //   "allergies": [],
  //   "createdAt": "2026-07-02T08:00:00.000Z",
  //   "updatedAt": "2026-07-11T10:00:00.000Z",
  //   "GSI1PK": "ADDRESS#742%20evergreen%20terrace",
  //   "GSI1SK": "PATIENT#456"
  // }

  /** Query via GSI1 (sparse index set only on METADATA items) — exact-match address lookup. */
  async findByAddress(address: string): Promise<Patient[]> {
    const result = await client.send(
      new QueryCommand({
        TableName: TABLE,
        IndexName: "AddressIndex",
        KeyConditionExpression: "GSI1PK = :pk",
        ExpressionAttributeValues: { ":pk": addressPK(address) },
      }),
    );
    return (result.Items || []).map((item) =>
      toDomain(item as PatientMetadataItem),
    );
  }

  /** Query the adjacency-list condition mapping items — exact-match condition lookup. */
  async findByCondition(
    condition: string,
  ): Promise<Array<Pick<Patient, "patientId" | "name" | "address">>> {
    const result = await client.send(
      new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: { ":pk": conditionPK(condition) },
      }),
    );
    return (result.Items || []).map((item) => {
      const mapItem = item as ConditionMapItem;
      return {
        patientId: mapItem.patientId,
        name: mapItem.name,
        address: mapItem.address,
      };
    });
  }
}

export const patientRepository = new PatientRepository();
