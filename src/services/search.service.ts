import { openSearchRepository, OpenSearchRepository } from '../repositories/opensearch.repository';
import { PatientSearchDocument } from '../models/patient';

export class SearchService {
  constructor(private readonly repo: OpenSearchRepository = openSearchRepository) {}

  searchByCondition(condition: string): Promise<PatientSearchDocument[]> {
    return this.repo.searchByCondition(condition);
  }
}

export const searchService = new SearchService();
