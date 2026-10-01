const express = require("express");

const {
    registerUser,
    loginUser
} = require("../controllers/authController");

const router = express.Router();


// ===============================
// AUTH ROUTES
// ===============================

// Register a new user
router.post("/register", registerUser);

// Login an existing user
router.post("/login", loginUser);


module.exports = router;
