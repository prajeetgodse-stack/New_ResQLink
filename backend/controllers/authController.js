const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/database");


// ===============================
// REGISTER USER
// ===============================

const registerUser = async (req, res) => {
    try {
        const { name, email, password, phone, location_id } = req.body;

        // 1. Check required fields
        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Name, email and password are required."
            });
        }

        // 2. Check whether email already exists
        const existingUser = await pool.query(
            "SELECT user_id FROM users WHERE email = $1",
            [email]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        // 3. Hash the password
        const passwordHash = await bcrypt.hash(password, 10);

        // 4. Create the user
        const result = await pool.query(
           `INSERT INTO users
    (name, email, password_hash, phone, role_id, location_id)
 VALUES
    ($1, $2, $3, $4, 1, $5)
 RETURNING user_id, name, email, phone, role_id, location_id`,
[
    name,
    email,
    passwordHash,
    phone || null,
    location_id || null
]
        );

        res.status(201).json({
            message: "User registered successfully.",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Registration error:", error);

        res.status(500).json({
            message: "Registration failed."
        });
    }
};


// ===============================
// LOGIN USER
// ===============================

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        // 1. Check required fields
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        // 2. Find user by email
        const result = await pool.query(
            `SELECT
                user_id,
                name,
                email,
                password_hash,
                role_id,
                location_id
             FROM users
             WHERE email = $1`,
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const user = result.rows[0];

        // 3. Compare entered password with stored hash
        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        // 4. Generate JWT token
        const token = jwt.sign(
            {
                user_id: user.user_id,
                role_id: user.role_id,
                location_id: user.location_id
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1h"
            }
        );

        // 5. Send successful login response
        res.json({
            message: "Login successful.",
            token: token,
            user: {
                user_id: user.user_id,
                name: user.name,
                email: user.email,
                role_id: user.role_id,
                location_id: user.location_id
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            message: "Login failed."
        });
    }
};


// ===============================
// EXPORT CONTROLLERS
// ===============================

module.exports = {
    registerUser,
    loginUser
};

