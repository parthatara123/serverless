import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { config } from "./env";

export const dynamoClient = DynamoDBDocumentClient.from(
  new DynamoDBClient(
    config.isOffline
      ? { region: "localhost", endpoint: "http://localhost:8000" }
      : {},
  ),
);
