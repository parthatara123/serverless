import { DynamoDBStreamEvent, DynamoDBStreamHandler } from 'aws-lambda';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { openSearchRepository } from '../repositories/opensearch.repository';
import { logger } from '../utils/logger';
import { PatientMetadataItem } from '../models/patient';

/**
 * Triggered by DynamoDB Streams on the Patients table. Only reacts to the METADATA item
 * (the full patient record) — condition adjacency-list items are DynamoDB-only bookkeeping
 * and don't need a search-index copy.
 */
export const handler: DynamoDBStreamHandler = async (event: DynamoDBStreamEvent) => {
  for (const record of event.Records) {
    try {
      if (record.eventName === 'REMOVE') {
        const oldImage = record.dynamodb?.OldImage;
        if (!oldImage) continue;
        const item = unmarshall(oldImage as Record<string, never>) as PatientMetadataItem;
        if (item.SK !== 'METADATA') continue;
        await openSearchRepository.deletePatient(item.patientId);
        continue;
      }

      const newImage = record.dynamodb?.NewImage;
      if (!newImage) continue;
      const item = unmarshall(newImage as Record<string, never>) as PatientMetadataItem;
      if (item.SK !== 'METADATA') continue;

      await openSearchRepository.indexPatient({
        patientId: item.patientId,
        name: item.name,
        address: item.address,
        conditions: item.conditions,
        allergies: item.allergies,
      });
    } catch (err) {
      logger.error({ err, recordId: record.eventID }, 'failed to sync stream record to OpenSearch');
      throw err; // let Lambda retry per maximumRetryAttempts in serverless.yml
    }
  }
};
