import { NextFunction, Request, Response } from "express";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  AuthFlowType,
} from "@aws-sdk/client-cognito-identity-provider";
import { config } from "../config/env";
import { UnauthorizedError } from "../utils/errors";
import { asyncHandler } from "../utils/asyncHandler";

// Created lazily: aws-jwt-verify validates userPoolId format eagerly, which would
// break module load (and any read-only route) before Cognito is provisioned/configured.
let verifier: ReturnType<typeof CognitoJwtVerifier.create> | undefined;

function getVerifier() {
  if (!verifier) {
    verifier = CognitoJwtVerifier.create({
      userPoolId: config.cognitoUserPoolId,
      tokenUse: "access",
      clientId: config.cognitoClientId,
    });
  }
  return verifier;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { sub: string; username: string };
    }
  }
}

export async function getToken(username: string, password: string) {
  const client = new CognitoIdentityProviderClient({
    region: config.cognitoRegion,
  });

  const command = new InitiateAuthCommand({
    AuthFlow: AuthFlowType.USER_PASSWORD_AUTH,
    ClientId: config.cognitoClientId,
    AuthParameters: {
      USERNAME: username,
      PASSWORD: password,
    },
  });

  const response = await client.send(command);
  const accessToken = response.AuthenticationResult?.AccessToken;
  const refreshToken = response.AuthenticationResult?.RefreshToken;

  if (!accessToken || !refreshToken) {
    throw new UnauthorizedError("Unable to retrieve Cognito tokens");
  }

  return {
    accessToken,
    refreshToken,
  };
}

/**
 * Verifies the Cognito access token on write operations (create/update/delete).
 * Read/query/search endpoints stay public per the assignment's requirement.
 *
 * IS_OFFLINE bypass: when running against DynamoDB Local (no real Cognito pool exists yet),
 * any bearer token is accepted so the full CRUD flow can be exercised locally/in Postman.
 * IS_OFFLINE is only ever set in local dev tooling (serverless-offline / manual `.env`) —
 * never set in a deployed Lambda environment — so this never weakens the real deployment.
 */
export const requireAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing bearer token");
    }
    const token = header.slice("Bearer ".length);

    if (config.isOffline) {
      req.user = { sub: "local-dev-user", username: "local-dev-user" };
      next();
      return;
    }

    try {
      const payload = await getVerifier().verify(token);
      req.user = {
        sub: payload.sub,
        username: String(payload.username ?? payload.sub),
      };
      next();
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }
  },
);
