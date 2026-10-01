const pool = require("../config/database");


// ======================================
// CREATE EMERGENCY REPORT
// Citizen
// ======================================

const createEmergencyReport = async (req, res) => {
    try {
        const {
            emergency_type_id,
            location_id,
            description
        } = req.body;

        // Check required fields
        if (!emergency_type_id || !location_id || !description) {
            return res.status(400).json({
                message: "Emergency type, location and description are required."
            });
        }

        // Get logged-in user's ID from JWT
        const reported_by = req.user.user_id;

        // Insert emergency report
        const result = await pool.query(
            `INSERT INTO emergency_reports
                (reported_by, emergency_type_id, location_id, description)
             VALUES
                ($1, $2, $3, $4)
             RETURNING
                report_id,
                reported_by,
                emergency_type_id,
                location_id,
                description,
                reported_at,
                status`,
            [
                reported_by,
                emergency_type_id,
                location_id,
                description
            ]
        );

        res.status(201).json({
            message: "Emergency report submitted successfully.",
            report: result.rows[0]
        });

    } catch (error) {
        console.error("Error creating emergency report:", error);

        res.status(500).json({
            message: "Failed to submit emergency report."
        });
    }
};


// ======================================
// GET ALL EMERGENCY REPORTS
// Administrator only
// ======================================

const getEmergencyReports = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                er.report_id,
                u.name AS reported_by,
                et.type_name,
                et.category,
                l.area_name,
                l.city,
                l.state,
                er.description,
                er.reported_at,
                er.status
            FROM emergency_reports er
            JOIN users u
                ON er.reported_by = u.user_id
            JOIN emergency_types et
                ON er.emergency_type_id = et.emergency_type_id
            JOIN locations l
                ON er.location_id = l.location_id
            ORDER BY er.reported_at DESC;
        `);

        res.json(result.rows);

    } catch (error) {
        console.error("Error fetching emergency reports:", error);

        res.status(500).json({
            message: "Failed to fetch emergency reports."
        });
    }
};

// ======================================
// CONFIRM EMERGENCY REPORT
// Administrator only
// ======================================

const confirmEmergencyReport = async (req, res) => {
    const client = await pool.connect();

    try {
        // Get report ID from URL
        const reportId = req.params.id;

        // Start transaction
        await client.query("BEGIN");

        // 1. Find the pending report
        const reportResult = await client.query(
            `SELECT
                report_id,
                reported_by,
                emergency_type_id,
                location_id,
                description,
                status
             FROM emergency_reports
             WHERE report_id = $1
             FOR UPDATE`,
            [reportId]
        );

        // 2. Check whether report exists
        if (reportResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Emergency report not found."
            });
        }

        const report = reportResult.rows[0];

        // 3. Check whether report is still pending
        if (report.status !== "Pending") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: `Report cannot be confirmed because its current status is ${report.status}.`
            });
        }

        // 4. Get emergency type name
        const typeResult = await client.query(
            `SELECT type_name
             FROM emergency_types
             WHERE emergency_type_id = $1`,
            [report.emergency_type_id]
        );

        if (typeResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: "Emergency type not found."
            });
        }

        const emergencyType = typeResult.rows[0].type_name;

        // 5. Create the actual emergency
        const emergencyResult = await client.query(
            `INSERT INTO emergencies
                (
                    emergency_type_id,
                    title,
                    description,
                    severity,
                    location_id,
                    reported_by,
                    status,
                    verified
                )
             VALUES
                (
                    $1,
                    $2,
                    $3,
                    $4,
                    $5,
                    $6,
                    'Active',
                    TRUE
                )
             RETURNING
                emergency_id,
                emergency_type_id,
                title,
                description,
                severity,
                location_id,
                reported_by,
                status,
                verified,
                reported_at`,
            [
                report.emergency_type_id,
                `${emergencyType} reported by citizen`,
                report.description,
                "High",
                report.location_id,
                report.reported_by
            ]
        );

        const emergency = emergencyResult.rows[0];

        // 6. Update report status
        await client.query(
            `UPDATE emergency_reports
             SET status = 'Confirmed'
             WHERE report_id = $1`,
            [reportId]
        );

        // 7. Commit transaction
        await client.query("COMMIT");

        // 8. Send response
        res.status(200).json({
            message: "Emergency report confirmed successfully.",
            emergency: emergency
        });

    } catch (error) {

        // Rollback if anything fails
        await client.query("ROLLBACK");

        console.error("Error confirming emergency report:", error);

        res.status(500).json({
            message: "Failed to confirm emergency report."
        });

    } finally {

        // Release database connection
        client.release();
    }
};
// ======================================
// EXPORT CONTROLLERS
// ======================================

module.exports = {
    createEmergencyReport,
    getEmergencyReports,
     confirmEmergencyReport
};

