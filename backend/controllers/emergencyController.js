const pool = require("../config/database");


// ======================================
// GET ALL EMERGENCIES
// ======================================

const getEmergencies = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                e.emergency_id,
                e.title,
                et.type_name,
                e.severity,
                l.area_name,
                l.city,
                e.status,
                e.verified,
                e.reported_at
            FROM emergencies e
            JOIN emergency_types et
                ON e.emergency_type_id = et.emergency_type_id
            JOIN locations l
                ON e.location_id = l.location_id
            ORDER BY e.reported_at DESC;
        `);

        res.json(result.rows);

    } catch (error) {
        console.error("Error fetching emergencies:", error);

        res.status(500).json({
            message: "Failed to fetch emergencies"
        });
    }
};


// ======================================
// GET EMERGENCY BY ID
// ======================================

const getEmergencyById = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(`
            SELECT
                e.emergency_id,
                e.title,
                e.description,
                et.type_name,
                et.category,
                e.severity,
                l.area_name,
                l.city,
                l.state,
                l.latitude,
                l.longitude,
                e.status,
                e.verified,
                e.reported_at,
                e.resolved_at
            FROM emergencies e
            JOIN emergency_types et
                ON e.emergency_type_id = et.emergency_type_id
            JOIN locations l
                ON e.location_id = l.location_id
            WHERE e.emergency_id = $1;
        `, [id]);

        // Emergency does not exist
        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Emergency not found."
            });
        }

        // Send emergency details
        res.json(result.rows[0]);

    } catch (error) {
        console.error("Error fetching emergency:", error);

        res.status(500).json({
            message: "Failed to fetch emergency."
        });
    }
};


// ======================================
// EXPORT CONTROLLERS
// ======================================

module.exports = {
    getEmergencies,
    getEmergencyById
};

