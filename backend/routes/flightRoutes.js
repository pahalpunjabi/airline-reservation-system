import express from "express";
import {
  addFlight,
  getFlights,
  searchFlights,
  deleteFlight,
  getAvailableDates,
  assignPilotToFlight,
  getSeatMap // <-- 1. ADD THIS IMPORT
} from "../controllers/FlightController.js";
import { protect, adminOnly } from "../middlewares/authMiddleware.js";

const router = express.Router();

// --- Public Search Routes (must come first) ---
router.get("/search", searchFlights);
router.get("/available-dates", getAvailableDates);

// --- NEW SEAT MAP ROUTE (must come before /:id) ---
// GET /api/flights/seat-map
router.get("/seat-map", getSeatMap); // <-- 2. ADD THIS ROUTE

// --- Admin & General Routes ---
router.get("/", getFlights); // Get all flights
router.post("/", protect, adminOnly, addFlight); // Add new flight (Admin)

// --- Routes with Parameters (must come last) ---
router.put("/:flightId/assign-pilot", protect, adminOnly, assignPilotToFlight); // Assign pilot (Admin)
router.delete("/:id", protect, adminOnly, deleteFlight); // Delete flight (Admin)

export default router;

