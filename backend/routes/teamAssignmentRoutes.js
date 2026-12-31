const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    assignRescueTeam,
    updateAssignmentStatus,
    getAllAssignments,
    getAssignmentById,
    getActiveAssignments,
    getAssignmentPeople
} = require("../controllers/teamAssignmentController");

const router = express.Router();


// =====================================================
// GET ALL ASSIGNMENTS
// =====================================================

router.get(
    "/",
    authenticateToken,
    authorizeRoles(4),
    getAllAssignments
);


// =====================================================
// GET ACTIVE ASSIGNMENTS
// =====================================================

router.get(
    "/active",
    authenticateToken,
    authorizeRoles(4),
    getActiveAssignments
);


// =====================================================
// GET PEOPLE FOR A TEAM ASSIGNMENT
// =====================================================

router.get(
    "/:id/people",
    authenticateToken,
    authorizeRoles(4),
    getAssignmentPeople
);


// =====================================================
// CREATE NEW ASSIGNMENT
// =====================================================

router.post(
    "/",
    authenticateToken,
    authorizeRoles(4),
    assignRescueTeam
);


// =====================================================
// UPDATE ASSIGNMENT STATUS
// =====================================================

router.patch(
    "/:id/status",
    authenticateToken,
    authorizeRoles(4),
    updateAssignmentStatus
);


// =====================================================
// GET ASSIGNMENT BY ID
// =====================================================

router.get(
    "/:id",
    authenticateToken,
    authorizeRoles(4),
    getAssignmentById
);


module.exports = router;
