
const pool = require("../config/database");

// 1. Get all active news updates
const getAllNews = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT n.news_id, n.title, n.description, n.source,
                    n.news_url, n.location_id, l.city, l.area_name,
                    n.published_at, n.created_at, n.is_active
             FROM news n
             LEFT JOIN locations l ON n.location_id = l.location_id
             WHERE n.is_active = TRUE
             ORDER BY n.published_at DESC`
        );

        res.status(200).json(result.rows);
    } catch (error) {
        console.error("Get news error:", error);
        res.status(500).json({ message: "Server error while fetching news." });
    }
};

// 2. Get news by ID
const getNewsById = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `SELECT n.*, l.city, l.area_name
             FROM news n
             LEFT JOIN locations l ON n.location_id = l.location_id
             WHERE n.news_id = $1 AND n.is_active = TRUE`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "News update not found." });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error("Get news by ID error:", error);
        res.status(500).json({ message: "Server error while fetching news." });
    }
};

// 3. Create a news update
const createNews = async (req, res) => {
    try {
        const {
            title,
            description,
            source,
            news_url,
            location_id,
            published_at
        } = req.body;

        if (!title || !description || !source) {
            return res.status(400).json({
                message: "Title, description and source are required."
            });
        }

        const result = await pool.query(
            `INSERT INTO news
             (title, description, source, news_url, location_id, published_at, is_active)
             VALUES ($1, $2, $3, $4, $5, COALESCE($6, CURRENT_TIMESTAMP), TRUE)
             RETURNING *`,
            [
                title,
                description,
                source,
                news_url || null,
                location_id || null,
                published_at || null
            ]
        );

        res.status(201).json({
            message: "News update created successfully.",
            news: result.rows[0]
        });
    } catch (error) {
        console.error("Create news error:", error);
        res.status(500).json({ message: "Server error while creating news." });
    }
};

// 4. Update an existing news update
const updateNews = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            title,
            description,
            source,
            news_url,
            location_id,
            published_at
        } = req.body;

        const result = await pool.query(
            `UPDATE news
             SET title = COALESCE($1, title),
                 description = COALESCE($2, description),
                 source = COALESCE($3, source),
                 news_url = COALESCE($4, news_url),
                 location_id = COALESCE($5, location_id),
                 published_at = COALESCE($6, published_at)
             WHERE news_id = $7
             RETURNING *`,
            [
                title ?? null,
                description ?? null,
                source ?? null,
                news_url ?? null,
                location_id ?? null,
                published_at ?? null,
                id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "News update not found." });
        }

        res.status(200).json({
            message: "News update updated successfully.",
            news: result.rows[0]
        });
    } catch (error) {
        console.error("Update news error:", error);
        res.status(500).json({ message: "Server error while updating news." });
    }
};

// 5. Deactivate a news update
const deactivateNews = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `UPDATE news
             SET is_active = FALSE
             WHERE news_id = $1
             RETURNING *`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "News update not found." });
        }

        res.status(200).json({
            message: "News update deactivated successfully.",
            news: result.rows[0]
        });
    } catch (error) {
        console.error("Deactivate news error:", error);
        res.status(500).json({ message: "Server error while deactivating news." });
    }
};

module.exports = {
    getAllNews,
    getNewsById,
    createNews,
    updateNews,
    deactivateNews
};
