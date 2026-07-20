# Deploy + Test Guide

Full step-by-step to deploy this API to AWS and test it in Postman, starting from scratch.

## 1. Prerequisites

- Node.js 18+ and npm
- An AWS account with an access key ID + secret access key (IAM user with permissions from
  `iam-deploy-policy.json` at the project root)

## 2. Install AWS CLI

**macOS:**
```bash
brew install awscli
```
No Homebrew:
```bash
curl "https://awscli.amazonaws.com/AWSCLIV2.pkg" -o "AWSCLIV2.pkg"
sudo installer -pkg AWSCLIV2.pkg -target /
```

**Windows (PowerShell, run as Administrator):**
```powershell
msiexec.exe /i https://awscli.amazonaws.com/AWSCLIV2.msi
```

**Linux:**
```bash
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install
```

Verify:
```bash
aws --version
```

## 3. Configure credentials

```bash
aws configure
```
Prompts:
```
AWS Access Key ID:     <your-access-key>
AWS Secret Access Key: <your-secret-key>
Default region name:   ap-south-1
Default output format: json
```

This writes `~/.aws/credentials` and `~/.aws/config` — Serverless Framework reads from here
automatically, no extra setup needed.

## 4. Install project dependencies

```bash
cd patient-management-api
npm install
```

## 5. Deploy

```bash
npm run deploy:dev
```

Runs `serverless deploy --stage dev`. Takes a few minutes — CloudFormation provisions DynamoDB
(table + GSI + stream), Cognito (User Pool + Client), OpenSearch Serverless (collection + security/
access policies), 2 Lambda functions (`api`, `streamSync`), and the API Gateway HTTP API.

Output looks like:
```
endpoints:
  ANY - https://abc123xyz.execute-api.ap-south-1.amazonaws.com/{proxy+}
functions:
  api: patient-management-api-dev-api
  streamSync: patient-management-api-dev-streamSync

Stack Outputs:
  PatientsTableName: patient-management-api-dev-patients
  CognitoUserPoolId: ap-south-1_XXXXXXXXX
  CognitoUserPoolClientId: 1a2b3c4d5e6f7g8h9i0j
  OpenSearchCollectionEndpoint: https://xxxxxxxx.ap-south-1.aoss.amazonaws.com
```

**Copy these 4 values** — needed below.

## 6. Create a Cognito test user

```bash
aws cognito-idp sign-up \
  --client-id <CognitoUserPoolClientId> \
  --username test@example.com \
  --password 'Passw0rd123!'

aws cognito-idp admin-confirm-sign-up \
  --user-pool-id <CognitoUserPoolId> \
  --username test@example.com
```

## 7. Get an access token

```bash
aws cognito-idp initiate-auth \
  --auth-flow USER_PASSWORD_AUTH \
  --client-id <CognitoUserPoolClientId> \
  --auth-parameters USERNAME=test@example.com,PASSWORD='Passw0rd123!'
```

Response has `AuthenticationResult.AccessToken` — copy that string.

*(Token expires in 60 min by default — re-run this command to get a fresh one.)*

## 8. Test in Postman

Import `postman/patient-management-api.postman_collection.json`, then set collection variables:
- `baseUrl` → the API Gateway URL from step 5 (e.g. `https://abc123xyz.execute-api.ap-south-1.amazonaws.com`)
- `accessToken` → the token from step 7

`Create Patient` / `Update Patient` / `Delete Patient` send it as `Authorization: Bearer {{accessToken}}`.
`Get Patient By Id` / `Find Patients By Address` / `Find Patients By Condition` / `Search Patients By
Condition` need no token.

## Troubleshooting

- **Deploy fails with a permissions error**: attach `iam-deploy-policy.json` to the IAM user (see
  README/DEPLOYMENT.md for the `aws iam create-policy` / `attach-user-policy` commands).
- **`401` on read routes**: shouldn't happen, those are public — check `baseUrl` matches exactly.
- **`403` from API Gateway**: usually a wrong path or trailing slash mismatch vs what
  `serverless deploy` printed.
- **Search endpoint returns nothing right after creating a patient**: OpenSearch is populated
  asynchronously via DynamoDB Streams — wait a second or two, then search.
- **`NotAuthorizedException` on initiate-auth**: password didn't meet the pool's policy
  (min 8 chars, upper+lower+number) or the user isn't confirmed yet — redo step 6.
