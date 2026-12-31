const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    getRescueTeams,
    updateTeamLocation,
    getTeamLocation,
    getTeamLocationHistory,
    getNearbyRescueTeams
} = require("../controllers/rescueTeamController");

const router = express.Router();


// Get all rescue teams
router.get(
    "/",
    authenticateToken,
    authorizeRoles(4),
    getRescueTeams
);


// Find nearby available rescue teams for an emergency
router.get(
    "/nearby/:emergencyId",
    authenticateToken,
    authorizeRoles(4),
    getNearbyRescueTeams
);


// Update rescue team location
router.patch(
    "/:id/location",
    authenticateToken,
    authorizeRoles(4),
    updateTeamLocation
);


// Get latest location of a rescue team
router.get(
    "/:id/location",
    authenticateToken,
    authorizeRoles(4),
    getTeamLocation
);


// Get location history of a rescue team
router.get(
    "/:id/location-history",
    authenticateToken,
    authorizeRoles(4),
    getTeamLocationHistory
);


module.exports = router;
