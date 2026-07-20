export const config = {
  stage: process.env.STAGE || 'dev',
  patientsTable: process.env.PATIENTS_TABLE || 'patient-management-api-dev-patients',
  openSearchEndpoint: process.env.OPENSEARCH_ENDPOINT || '',
  openSearchIndex: process.env.OPENSEARCH_INDEX || 'patients',
  cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
  cognitoRegion: process.env.COGNITO_REGION || 'ap-south-1',
  isOffline: process.env.IS_OFFLINE === 'true',
};
