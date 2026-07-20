import { Router } from "express";
import {
  createPatient,
  deletePatient,
  findPatientsByAddress,
  findPatientsByCondition,
  getPatient,
  searchPatientsByCondition,
  updatePatient,
} from "../controllers/patient.controller";
import { requireAuth } from "../middleware/auth";

const router = Router();

// Query endpoints (placed before /:id to keep intent explicit — Express already
// disambiguates by segment count, but this ordering documents precedence).

router.get("/query/address", findPatientsByAddress);
router.get("/query/condition", findPatientsByCondition);
router.get("/search", searchPatientsByCondition);

router.post("/", requireAuth, createPatient);
router.get("/:id", getPatient);
router.put("/:id", requireAuth, updatePatient);
router.delete("/:id", requireAuth, deletePatient);

export default router;
