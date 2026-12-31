
const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    getAllAlerts,
    getAlertById,
    createAlert,
    deactivateAlert,
    ingestSachetAlerts,
    ingestGNewsAlerts
} = require("../controllers/alertController");

// ======================================
// AUTHENTICATION
// ======================================

router.use(authenticateToken);

// ======================================
// TEMPORARY ROUTE DIAGNOSTIC
// ======================================

router.get("/test-route", (req, res) => {
    res.status(200).json({
        message: "Alert router is working correctly."
    });
});

// ======================================
// 1. GET ALL ACTIVE ALERTS
// ======================================

router.get("/", getAllAlerts);

// ======================================
// 2. INGEST OFFICIAL SACHET ALERTS
// ADMINISTRATOR ONLY (ROLE ID 4)
// ======================================

router.post(
    "/ingest/sachet",
    authorizeRoles(4),
    ingestSachetAlerts
);

// ======================================
// 3. INGEST GNEWS ARTICLES
// ADMINISTRATOR ONLY (ROLE ID 4)
// ======================================

router.post(
    "/ingest/gnews",
    authorizeRoles(4),
    ingestGNewsAlerts
);

// ======================================
// 4. CREATE A NEW ALERT
// ADMINISTRATOR ONLY
// ======================================

router.post(
    "/",
    authorizeRoles(4),
    createAlert
);

// ======================================
// 5. DEACTIVATE AN ALERT
// ADMINISTRATOR ONLY
// ======================================

router.patch(
    "/:id/deactivate",
    authorizeRoles(4),
    deactivateAlert
);

// ======================================
// 6. GET ALERT BY ID
// ======================================

router.get("/:id", getAlertById);

// ======================================
// EXPORT ROUTER
// ======================================

module.exports = router;
