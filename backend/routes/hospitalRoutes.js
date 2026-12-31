const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    getHospitals,
    getHospitalById,
    getHospitalBeds
} = require("../controllers/hospitalController");

const router = express.Router();


// =====================================================
// GET ALL HOSPITALS
// =====================================================

router.get(
    "/",
    authenticateToken,
    authorizeRoles(4),
    getHospitals
);


// =====================================================
// GET HOSPITAL BEDS
// =====================================================

router.get(
    "/:id/beds",
    authenticateToken,
    authorizeRoles(4),
    getHospitalBeds
);


// =====================================================
// GET HOSPITAL BY ID
// =====================================================

router.get(
    "/:id",
    authenticateToken,
    authorizeRoles(4),
    getHospitalById
);


module.exports = router;
