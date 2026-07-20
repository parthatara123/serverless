export interface Patient {
  patientId: string;
  name: string;
  address: string;
  conditions: string[];
  allergies: string[];
  createdAt: string;
  updatedAt: string;
}

export type CreatePatientInput = Pick<Patient, 'name' | 'address' | 'conditions' | 'allergies'>;

export type UpdatePatientInput = Partial<CreatePatientInput>;

// DynamoDB single-table item shapes (internal to the repository layer).

export interface PatientMetadataItem {
  PK: string; // PATIENT#<patientId>
  SK: 'METADATA';
  GSI1PK: string; // ADDRESS#<address>
  GSI1SK: string; // PATIENT#<patientId>
  patientId: string;
  name: string;
  address: string;
  conditions: string[];
  allergies: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ConditionMapItem {
  PK: string; // CONDITION#<condition>
  SK: string; // PATIENT#<patientId>
  patientId: string;
  name: string;
  address: string;
}

export interface PatientSearchDocument {
  patientId: string;
  name: string;
  address: string;
  conditions: string[];
  allergies: string[];
}
