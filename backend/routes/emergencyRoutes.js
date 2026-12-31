const express = require("express");

const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    getEmergencies,
    getEmergencyById,
    updateEmergencySeverity,
    updateEmergencyStatus
} = require("../controllers/emergencyController");

const router = express.Router();

// GET ALL EMERGENCIES
router.get("/", authenticateToken, getEmergencies);

// GET EMERGENCY BY ID
router.get("/:id", authenticateToken, getEmergencyById);

// UPDATE EMERGENCY SEVERITY - ADMIN ONLY
router.patch(
    "/:id/severity",
    authenticateToken,
    authorizeRoles(4),
    updateEmergencySeverity
);

// UPDATE EMERGENCY STATUS - ADMIN ONLY
router.patch(
    "/:id/status",
    authenticateToken,
    authorizeRoles(4),
    updateEmergencyStatus
);

module.exports = router;
