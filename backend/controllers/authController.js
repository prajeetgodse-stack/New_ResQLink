
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/database");

// GENERATE JWT TOKEN
const generateToken = (user) => {
    return jwt.sign(
        {
            user_id: user.user_id,
            role_id: user.role_id,
            location_id: user.location_id
        },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );
};


// ======================================
// REGISTER USER
// Existing registration - preserved
// ======================================

const registerUser = async (req, res) => {
    try {
        const { name, email, password, phone, location_id } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Name, email and password are required."
            });
        }

        const existingUser = await pool.query(
            "SELECT user_id FROM users WHERE email = $1",
            [email]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `INSERT INTO users
            (name, email, password_hash, phone, role_id, location_id)
            VALUES ($1, $2, $3, $4, 1, $5)
            RETURNING user_id, name, email, phone, role_id, location_id`,
            [name, email, passwordHash, phone || null, location_id || null]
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


// ======================================
// ADMIN LOGIN
// Existing email/password login - preserved
// ======================================

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const result = await pool.query(
            `SELECT user_id, name, email, password_hash,
                    role_id, location_id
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

        if (!user.password_hash) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = generateToken(user);

        res.json({
            message: "Login successful.",
            token,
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


// ======================================
// CITIZEN LOGIN
// Full name + 10-digit phone number
// ======================================

const citizenLogin = async (req, res) => {
    try {
        const { name, phone } = req.body;

        if (!name || !phone) {
            return res.status(400).json({
                message: "Full name and phone number are required."
            });
        }

        const cleanName = name.trim();
        const cleanPhone = String(phone).trim();

        if (!/^\d{10}$/.test(cleanPhone)) {
            return res.status(400).json({
                message: "Please enter a valid 10-digit phone number."
            });
        }

        // Check whether this phone number already belongs
        // to a citizen account.
        const existingUser = await pool.query(
            `SELECT user_id, name, phone, role_id, location_id
             FROM users
             WHERE phone = $1 AND role_id = 1
             LIMIT 1`,
            [cleanPhone]
        );

        let user;

        if (existingUser.rows.length > 0) {

            user = existingUser.rows[0];

            // Prevent silently changing the name of an
            // existing account using the same phone number.
            if (
                user.name.trim().toLowerCase() !==
                cleanName.toLowerCase()
            ) {
                return res.status(409).json({
                    message: "This phone number is already associated with a different citizen name."
                });
            }

        } else {

            // Create a new citizen account.
            const result = await pool.query(
                `INSERT INTO users
                (name, phone, role_id)
                VALUES ($1, $2, 1)
                RETURNING user_id, name, phone, role_id, location_id`,
                [cleanName, cleanPhone]
            );

            user = result.rows[0];
        }

        // Generate a limited citizen JWT.
        const token = generateToken(user);

        res.status(200).json({
            message: "Citizen login successful.",
            token,
            user: {
                user_id: user.user_id,
                name: user.name,
                phone: user.phone,
                role_id: user.role_id,
                location_id: user.location_id
            }
        });

    } catch (error) {
        console.error("Citizen login error:", error);

        res.status(500).json({
            message: "Citizen login failed."
        });
    }
};


module.exports = {
    registerUser,
    loginUser,
    citizenLogin
};
