
const express = require("express");

const authenticateToken = require("../middleware/authMiddleware");

const {
    getLocations
} = require("../controllers/locationController");

const router = express.Router();

// GET ALL LOCATIONS
router.get(
    "/",
    authenticateToken,
    getLocations
);

module.exports = router;
