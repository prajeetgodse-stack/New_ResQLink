
const express = require("express");

const {
    registerUser,
    loginUser,
    citizenLogin
} = require("../controllers/authController");

const router = express.Router();

// ======================================
// USER REGISTRATION
// ======================================

router.post("/register", registerUser);


// ======================================
// ADMIN LOGIN
// ======================================

router.post("/login", loginUser);


// ======================================
// CITIZEN LOGIN
// ======================================

router.post("/citizen-login", citizenLogin);


module.exports = router;

