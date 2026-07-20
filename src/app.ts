import express, { Request, Response } from "express";
import pinoHttp from "pino-http";
import patientRoutes from "./routes/patient.routes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { logger } from "./utils/logger";

export function createApp() {
  const app = express();

  app.use(express.json());
  app.use(pinoHttp({ logger }));

  app.get("/health", (_req: Request, res: Response) =>
    res.status(200).json({ status: "ok" }),
  );
  app.use("/patients", patientRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
