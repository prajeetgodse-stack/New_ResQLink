
const pool = require("../config/database");

// ======================================
// GET ALL MAHARASHTRA LOCATIONS
// ======================================

const getLocations = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                location_id,
                area_name,
                city,
                state,
                latitude,
                longitude
            FROM locations
            WHERE LOWER(state) = 'maharashtra'
            ORDER BY city ASC, area_name ASC;
        `);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Error fetching locations:", error);

        res.status(500).json({
            message: "Failed to fetch locations."
        });
    }
};

module.exports = {
    getLocations
};
