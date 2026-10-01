const express = require("express");

const authenticateToken = require("../middleware/authMiddleware");

const {
    getEmergencies,
    getEmergencyById
} = require("../controllers/emergencyController");

const router = express.Router();


// ======================================
// GET ALL EMERGENCIES
// ======================================

router.get("/", authenticateToken, getEmergencies);


// ======================================
// GET EMERGENCY BY ID
// ======================================

router.get("/:id", authenticateToken, getEmergencyById);


module.exports = router;



