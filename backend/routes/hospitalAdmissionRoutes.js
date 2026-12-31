
const express = require("express");
const router = express.Router();

const {
    createHospitalAdmission
} = require("../controllers/hospitalAdmissionController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.post(
    "/",
    authenticateToken,
    authorizeRoles(4),
    createHospitalAdmission
);

module.exports = router;

