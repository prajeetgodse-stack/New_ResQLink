const express = require("express");

const router = express.Router();

// Middleware
const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// Controller functions
const {
    getResourceInventory,
    allocateResources,
    recordResourceUsage,
    recordResourceReturn,
    getResourceAllocations
} = require("../controllers/resourceController");

// All resource management routes require admin authentication
router.use(authenticateToken);
router.use(authorizeRoles(4));

// GET available resource inventory
router.get("/inventory", getResourceInventory);

// POST allocate resources
router.post("/allocate", allocateResources);

// POST record resource usage
router.post("/usage", recordResourceUsage);

// POST record resource returns
router.post("/return", recordResourceReturn);

// GET resource allocation history
router.get("/allocations", getResourceAllocations);

module.exports = router;
