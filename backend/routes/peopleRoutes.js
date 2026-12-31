const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    getPeople,
    getPersonById,
    createPerson,
    updateRescueStatus
} = require("../controllers/peopleController");

const router = express.Router();


// =====================================================
// GET ALL PEOPLE
// =====================================================

router.get(
    "/",
    authenticateToken,
    authorizeRoles(4),
    getPeople
);


// =====================================================
// CREATE A NEW PERSON
// =====================================================

router.post(
    "/",
    authenticateToken,
    authorizeRoles(4),
    createPerson
);


// =====================================================
// UPDATE RESCUE STATUS
// =====================================================

router.patch(
    "/:id/status",
    authenticateToken,
    authorizeRoles(4),
    updateRescueStatus
);


// =====================================================
// GET PERSON BY ID
// =====================================================

router.get(
    "/:id",
    authenticateToken,
    authorizeRoles(4),
    getPersonById
);


module.exports = router;
