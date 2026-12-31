
const express = require("express");
const cors = require("cors");
const pool = require("./config/database");

const app = express();

// ======================================
// IMPORT ROUTE FILES
// ======================================

const authRoutes = require("./routes/authRoutes");
const emergencyRoutes = require("./routes/emergencyRoutes");
const emergencyReportRoutes = require("./routes/emergencyReportRoutes");
const rescueTeamRoutes = require("./routes/rescueTeamRoutes");
const teamAssignmentRoutes = require("./routes/teamAssignmentRoutes");
const peopleRoutes = require("./routes/peopleRoutes");
const hospitalRoutes = require("./routes/hospitalRoutes");
const hospitalAdmissionRoutes = require("./routes/hospitalAdmissionRoutes");
const resourceRoutes = require("./routes/resourceRoutes");
const newsRoutes = require("./routes/newsRoutes");
const alertRoutes = require("./routes/alertRoutes");
const locationRoutes = require("./routes/locationRoutes");

// ======================================
// MIDDLEWARE
// ======================================

app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json());

// ======================================
// API ROUTES
// ======================================

app.use("/api/auth", authRoutes);
app.use("/api/emergencies", emergencyRoutes);
app.use("/api/emergency-reports", emergencyReportRoutes);
app.use("/api/rescue-teams", rescueTeamRoutes);
app.use("/api/team-assignments", teamAssignmentRoutes);
app.use("/api/people", peopleRoutes);
app.use("/api/hospitals", hospitalRoutes);
app.use("/api/hospital-admissions", hospitalAdmissionRoutes);
app.use("/api/resources", resourceRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/locations", locationRoutes);

// ======================================
// HOME ROUTE
// ======================================

app.get("/", (req, res) => {
    res.status(200).json({
        message: "Welcome to ResQLink API",
        status: "Server is running"
    });
});

// ======================================
// DATABASE CONNECTION TEST
// ======================================

app.get("/db-test", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.status(200).json({
            message: "Database connected successfully",
            time: result.rows[0].now
        });

    } catch (error) {
        console.error("Database connection error:", error);

        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

// ======================================
// SERVER PORT
// ======================================

const PORT = process.env.PORT || 5000;

// ======================================
// START SERVER
// ======================================

app.listen(PORT, () => {
    console.log(`ResQLink server running on port ${PORT}`);
});
