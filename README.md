# Patient Management API

Serverless Patient Management REST API — Node.js + TypeScript, deployed on AWS Lambda + API Gateway,
backed by DynamoDB (single-table design), secured with Cognito, and searchable via OpenSearch.

## Stack

| Concern           | Choice                                                              |
|--------------------|----------------------------------------------------------------------|
| Language           | TypeScript (strict mode)                                            |
| HTTP framework     | Express, wrapped for Lambda via `serverless-http`                    |
| IaC / deploy       | Serverless Framework v3 (`serverless.yml`)                          |
| Data store         | DynamoDB — single table, adjacency-list pattern for conditions       |
| Auth               | AWS Cognito User Pool (JWT access-token verification)                |
| Full-text search   | OpenSearch Serverless, kept in sync via DynamoDB Streams             |
| Validation         | Zod                                                                  |
| Logging            | pino / pino-http                                                     |
| Tests              | Jest + Supertest + aws-sdk-client-mock                               |

## Architecture

```
Client → API Gateway (HTTP API) → Lambda (Express app) → DynamoDB (CRUD, address/condition query)
                                                        ↘ DynamoDB Streams → Lambda (streamSync) → OpenSearch
                                                                                                      ↑
Client → API Gateway → Lambda (Express app) → OpenSearch  (GET /patients/search?condition=X) ────────┘
```

- Writes (`POST` / `PUT` / `DELETE`) go through Cognito-authenticated routes and hit DynamoDB directly.
- DynamoDB Streams triggers a second Lambda (`streamSync`) that mirrors the patient record into
  OpenSearch on every insert/update/delete, so the search index never needs a direct write path.
- `GET /patients/query/address` and `GET /patients/query/condition` are exact-match lookups served
  straight from DynamoDB (via a GSI and an adjacency-list item, respectively).
- `GET /patients/search` is the OpenSearch-backed full-text/fuzzy search endpoint required by the
  assignment's "Search Functionality" section.

## Data model (DynamoDB single table)

Table `patient-management-api-<stage>-patients`, partition key `PK`, sort key `SK`.

| Item type            | PK                     | SK                | Notes                                             |
|-----------------------|------------------------|-------------------|----------------------------------------------------|
| Patient record        | `PATIENT#<id>`         | `METADATA`        | Full record; carries `GSI1PK`/`GSI1SK` for address |
| Condition mapping     | `CONDITION#<condition>`| `PATIENT#<id>`    | One item per condition (adjacency list)            |

**GSI1 — `AddressIndex`**: `GSI1PK = ADDRESS#<address>`, `GSI1SK = PATIENT#<id>`. Set only on the
METADATA item (sparse index), queried for `GET /patients/query/address`.

**Why not a GSI directly on `conditions`?** DynamoDB can't index into a list attribute — a GSI key
must be a single scalar. Two options exist: (1) denormalize into a second table/adjacency item per
condition (chosen here — cheap writes, O(1) exact-match reads, standard DynamoDB modeling pattern),
or (2) scan-and-filter (doesn't scale). Fuzzy/partial condition matching is delegated entirely to
OpenSearch, which is what it's built for.

## API Endpoints

| Method | Path                                | Auth | Description                                  |
|--------|--------------------------------------|------|-----------------------------------------------|
| POST   | `/patients`                          | Yes  | Create a patient                              |
| GET    | `/patients/:id`                      | No   | Get a patient by ID                           |
| PUT    | `/patients/:id`                      | Yes  | Update a patient                              |
| DELETE | `/patients/:id`                      | Yes  | Delete a patient                              |
| GET    | `/patients/query/address?address=`   | No   | Exact-match address lookup (DynamoDB GSI)     |
| GET    | `/patients/query/condition?condition=` | No | Exact-match condition lookup (DynamoDB)       |
| GET    | `/patients/search?condition=`        | No   | Full-text condition search (OpenSearch)       |
| GET    | `/health`                            | No   | Health check                                  |

Request/response examples: see `postman/patient-management-api.postman_collection.json`.

## Run locally

Prerequisites: Node.js 18+, npm.

```bash
npm install
cp .env.example .env   # fill in values once Cognito/DynamoDB/OpenSearch exist, or leave blank for read-only local testing
npm run dev             # starts Express on http://localhost:3000 (no Lambda involved)
```

Notes on local dev:
- `npm run dev` runs the plain Express app directly (`src/server.ts`) — no AWS emulation needed to
  exercise routing/validation/business logic.
- To exercise real AWS calls locally (DynamoDB, OpenSearch, Cognito), either point `.env` at real
  dev-stage AWS resources, or run `npm run offline` (`serverless-offline`, requires DynamoDB Local /
  a reachable OpenSearch endpoint).
- Protected routes (`POST` / `PUT` / `DELETE`) require a Cognito access token in
  `Authorization: Bearer <token>`. Obtain one via `aws cognito-idp initiate-auth` against the
  deployed User Pool (see `DEPLOYMENT.md`).

## Test

```bash
npm test
```

Unit tests cover the service layer (business logic, mocked repository), the repository layer
(DynamoDB calls mocked via `aws-sdk-client-mock`), and the HTTP layer (Supertest against the Express
app, with the service layer and Cognito verifier mocked).

## Deploy

See `DEPLOYMENT.md`.

```bash
npm run deploy:dev
```
