import express from "express";
import {
  suggestNames,
  generateNames,
  getMeaning,
} from "../controllers/nameController.js";

const router = express.Router();

router.post("/suggest", suggestNames);
router.post("/generate", generateNames);
router.post("/meaning", getMeaning);

export default router;
