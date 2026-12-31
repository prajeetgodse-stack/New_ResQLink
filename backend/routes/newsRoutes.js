
const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    getAllNews,
    getNewsById,
    createNews,
    updateNews,
    deactivateNews
} = require("../controllers/newsController");

// All news routes require authentication
router.use(authenticateToken);

// View news
router.get("/", getAllNews);
router.get("/:id", getNewsById);

// Only administrators can manage news
router.post("/", authorizeRoles(4), createNews);
router.patch("/:id", authorizeRoles(4), updateNews);
router.patch("/:id/deactivate", authorizeRoles(4), deactivateNews);

module.exports = router;

