
const express = require("express");

const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    createEmergencyReport,
    getEmergencyReports,
    getMyEmergencyReports,
    reviewEmergencyReport,
    confirmEmergencyReport,
    rejectEmergencyReport
} = require("../controllers/emergencyReportController");

const router = express.Router();

// Citizen: Submit a new emergency report
router.post(
    "/",
    authenticateToken,
    authorizeRoles(1),
    createEmergencyReport
);

// Citizen: View their own submitted emergency reports
// Keep this route before the general GET route.
router.get(
    "/my-reports",
    authenticateToken,
    authorizeRoles(1),
    getMyEmergencyReports
);

// Admin: View all emergency reports
router.get(
    "/",
    authenticateToken,
    authorizeRoles(4),
    getEmergencyReports
);

// Admin: Mark an emergency report for review
router.patch(
    "/:id/review",
    authenticateToken,
    authorizeRoles(4),
    reviewEmergencyReport
);

// Admin: Confirm an emergency report
router.patch(
    "/:id/confirm",
    authenticateToken,
    authorizeRoles(4),
    confirmEmergencyReport
);

// Admin: Reject an emergency report
router.patch(
    "/:id/reject",
    authenticateToken,
    authorizeRoles(4),
    rejectEmergencyReport
);

module.exports = router;
