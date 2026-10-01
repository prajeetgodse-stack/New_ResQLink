const express = require("express");

const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    createEmergencyReport,
    getEmergencyReports,
    confirmEmergencyReport
} = require("../controllers/emergencyReportController");

const router = express.Router();


// ======================================
// CREATE EMERGENCY REPORT
// Citizen only
// ======================================

router.post(
    "/",
    authenticateToken,
    authorizeRoles(1),
    createEmergencyReport
);


// ======================================
// GET ALL EMERGENCY REPORTS
// Administrator only
// ======================================

router.get(
    "/",
    authenticateToken,
    authorizeRoles(4),
    getEmergencyReports
);


// ======================================
// CONFIRM EMERGENCY REPORT
// Administrator only
// ======================================

router.patch(
    "/:id/confirm",
    authenticateToken,
    authorizeRoles(4),
    confirmEmergencyReport
);


module.exports = router;

