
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

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Emergency not found."
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error("Error fetching emergency:", error);

        res.status(500).json({
            message: "Failed to fetch emergency."
        });
    }
};


// ======================================
// UPDATE EMERGENCY SEVERITY
// Administrator only
// ======================================

const updateEmergencySeverity = async (req, res) => {
    try {
        const { id } = req.params;
        const { severity } = req.body;

        const allowedSeverities = [
            "Low",
            "Medium",
            "High",
            "Critical"
        ];

        if (!allowedSeverities.includes(severity)) {
            return res.status(400).json({
                message: "Invalid severity. Use Low, Medium, High or Critical."
            });
        }

        const result = await pool.query(
            `UPDATE emergencies
             SET severity = $1
             WHERE emergency_id = $2
               AND verified = TRUE
               AND status NOT IN ('Resolved', 'Cancelled')
             RETURNING emergency_id, title, severity, status`,
            [severity, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Emergency not found or cannot be updated."
            });
        }

        res.status(200).json({
            message: "Emergency severity updated successfully.",
            emergency: result.rows[0]
        });

    } catch (error) {
        console.error("Error updating emergency severity:", error);

        res.status(500).json({
            message: "Failed to update emergency severity."
        });
    }
};


// ======================================
// UPDATE EMERGENCY STATUS
// Administrator only
// ======================================

const updateEmergencyStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const allowedStatuses = [
            "Active",
            "In Progress",
            "Resolved",
            "Cancelled"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid status. Use Active, In Progress, Resolved or Cancelled."
            });
        }

        const result = await pool.query(
            `UPDATE emergencies
             SET status = $1,
                 resolved_at = CASE
                     WHEN $2 = TRUE THEN CURRENT_TIMESTAMP
                     ELSE NULL
                 END
             WHERE emergency_id = $3
               AND verified = TRUE
               AND status NOT IN ('Resolved', 'Cancelled')
             RETURNING
                emergency_id,
                title,
                severity,
                status,
                resolved_at`,
            [status, status === "Resolved", id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Emergency not found or cannot be updated."
            });
        }

        res.status(200).json({
            message: "Emergency status updated successfully.",
            emergency: result.rows[0]
        });

    } catch (error) {
        console.error("Error updating emergency status:", error);

        res.status(500).json({
            message: "Failed to update emergency status."
        });
    }
};


// ======================================
// EXPORT CONTROLLERS
// ======================================

module.exports = {
    getEmergencies,
    getEmergencyById,
    updateEmergencySeverity,
    updateEmergencyStatus
};


