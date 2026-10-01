const express = require("express");
const pool = require("./config/database");

const emergencyRoutes = require("./routes/emergencyRoutes");
const authRoutes = require("./routes/authRoutes");
const emergencyReportRoutes = require("./routes/emergencyReportRoutes");

const app = express();


// ======================================
// MIDDLEWARE
// ======================================

app.use(express.json());


// ======================================
// PORT
// ======================================

const PORT = 5000;


// ======================================
// ROUTES
// ======================================

app.use("/api/emergencies", emergencyRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/emergency-reports", emergencyReportRoutes);


// ======================================
// HOME ROUTE
// ======================================

app.get("/", (req, res) => {
    res.send("ResQLink Backend is running!");
});


// ======================================
// DATABASE TEST
// ======================================

app.get("/db-test", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            message: "Database connected successfully!",
            time: result.rows[0].now
        });

    } catch (error) {
        console.error("Database connection error:", error);

        res.status(500).json({
            message: "Database connection failed!"
        });
    }
});


// ======================================
// START SERVER
// ======================================

app.listen(PORT, () => {
    console.log(`ResQLink server running on http://localhost:${PORT}`);
});


