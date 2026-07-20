import { Client } from "@opensearch-project/opensearch";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { AwsSigv4Signer } = require("@opensearch-project/opensearch/aws");
import { defaultProvider } from "@aws-sdk/credential-provider-node";
import { config } from "../config/env";
import { PatientSearchDocument } from "../models/patient";

let client: Client | undefined;

function getClient(): Client {
  if (client) return client;

  client = config.isOffline
    ? new Client({ node: "http://localhost:9200" })
    : new Client({
        ...AwsSigv4Signer({
          region: config.cognitoRegion,
          service: "aoss",
          getCredentials: () => defaultProvider()(),
        }),
        node: config.openSearchEndpoint,
      });

  return client;
}

const INDEX = config.openSearchIndex;

export class OpenSearchRepository {
  async ensureIndex(): Promise<void> {
    const exists = await getClient().indices.exists({ index: INDEX });
    if (!exists.body) {
      await getClient().indices.create({
        index: INDEX,
        body: {
          mappings: {
            properties: {
              patientId: { type: "keyword" },
              name: { type: "text" },
              address: { type: "text" },
              conditions: { type: "text" },
              allergies: { type: "text" },
            },
          },
        },
      });
    }
  }

  async indexPatient(doc: PatientSearchDocument): Promise<void> {
    await getClient().index({
      index: INDEX,
      id: doc.patientId,
      body: doc,
      refresh: true,
    });
  }

  async deletePatient(patientId: string): Promise<void> {
    await getClient()
      .delete({ index: INDEX, id: patientId, refresh: true })
      .catch((err: { meta?: { statusCode?: number } }) => {
        if (err?.meta?.statusCode !== 404) throw err;
      });
  }

  async searchByCondition(condition: string): Promise<PatientSearchDocument[]> {
    const result = await getClient().search({
      index: INDEX,
      body: {
        query: {
          match: { conditions: condition },
        },
      },
    });
    return result.body.hits.hits.map(
      (hit: { _source: PatientSearchDocument }) => hit._source,
    );
  }
}

export const openSearchRepository = new OpenSearchRepository();
