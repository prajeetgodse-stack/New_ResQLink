
const pool = require("../config/database");

const {
    ingestSachetAlerts: runSachetIngestion
} = require("../services/sachetAlertService");

const {
    ingestGNewsArticles: runGNewsIngestion
} = require("../services/gnewsService");

// ======================================
// HELPER: LOCATION DATA FOR ALERTS
// ======================================

const ALERT_LOCATION_QUERY = `
    LEFT JOIN LATERAL (
        SELECT
            jsonb_agg(
                jsonb_build_object(
                    'location_id', matched.location_id,
                    'area_name', matched.area_name,
                    'city', matched.city
                )
                ORDER BY matched.location_id
            ) AS locations
        FROM (
            SELECT DISTINCT
                l.location_id,
                l.area_name,
                l.city
            FROM alert_locations al
            JOIN locations l
                ON l.location_id = al.location_id
            WHERE al.alert_id = a.alert_id

            UNION

            SELECT
                l.location_id,
                l.area_name,
                l.city
            FROM locations l
            WHERE l.location_id = a.location_id
              AND NOT EXISTS (
                  SELECT 1
                  FROM alert_locations al
                  WHERE al.alert_id = a.alert_id
              )
        ) matched
    ) location_data ON TRUE
`;

// ======================================
// 1. GET ALL ACTIVE ALERTS
// ======================================

const getAllAlerts = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                a.alert_id,
                a.emergency_id,
                a.title,
                a.message,
                a.alert_type,
                a.severity,
                a.created_at,
                a.expires_at,
                a.is_active,
                a.location_id,
                l.city,
                l.area_name,
                COALESCE(
                    location_data.locations,
                    '[]'::jsonb
                ) AS locations,
                a.source_name,
                a.external_id,
                a.source_url,
                a.published_at,
                a.is_official
             FROM alerts a
             LEFT JOIN locations l
                ON a.location_id = l.location_id
             ${ALERT_LOCATION_QUERY}
             WHERE a.is_active = TRUE
               AND (
                   a.expires_at IS NULL
                   OR a.expires_at > CURRENT_TIMESTAMP
               )
             ORDER BY a.created_at DESC`
        );

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Get alerts error:", error);

        res.status(500).json({
            message: "Server error while fetching alerts."
        });
    }
};

// ======================================
// 2. GET ALERT BY ID
// ======================================

const getAlertById = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `SELECT
                a.*,
                l.city,
                l.area_name,
                COALESCE(
                    location_data.locations,
                    '[]'::jsonb
                ) AS locations
             FROM alerts a
             LEFT JOIN locations l
                ON a.location_id = l.location_id
             ${ALERT_LOCATION_QUERY}
             WHERE a.alert_id = $1
               AND a.is_active = TRUE
               AND (
                   a.expires_at IS NULL
                   OR a.expires_at > CURRENT_TIMESTAMP
               )`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Alert not found or expired."
            });
        }

        res.status(200).json(result.rows[0]);

    } catch (error) {
        console.error("Get alert by ID error:", error);

        res.status(500).json({
            message: "Server error while fetching alert."
        });
    }
};

// ======================================
// 3. CREATE A NEW ALERT
// ======================================

const createAlert = async (req, res) => {
    try {
        const {
            emergency_id,
            title,
            message,
            alert_type,
            severity,
            expires_at,
            location_id
        } = req.body;

        const allowedSeverities = [
            "Low",
            "Medium",
            "High",
            "Critical"
        ];

        if (!title || !message || !severity) {
            return res.status(400).json({
                message: "Title, message and severity are required."
            });
        }

        if (!allowedSeverities.includes(severity)) {
            return res.status(400).json({
                message:
                    "Invalid severity. Use Low, Medium, High or Critical."
            });
        }

        if (emergency_id !== undefined && emergency_id !== null) {
            const emergency = await pool.query(
                `SELECT emergency_id
                 FROM emergencies
                 WHERE emergency_id = $1`,
                [emergency_id]
            );

            if (emergency.rows.length === 0) {
                return res.status(404).json({
                    message: "Emergency not found."
                });
            }
        }

        if (location_id !== undefined && location_id !== null) {
            const location = await pool.query(
                `SELECT location_id
                 FROM locations
                 WHERE location_id = $1`,
                [location_id]
            );

            if (location.rows.length === 0) {
                return res.status(404).json({
                    message: "Location not found."
                });
            }
        }

        if (
            expires_at &&
            Number.isNaN(Date.parse(expires_at))
        ) {
            return res.status(400).json({
                message: "Invalid expiry date."
            });
        }

        const result = await pool.query(
            `INSERT INTO alerts (
                emergency_id,
                title,
                message,
                alert_type,
                severity,
                expires_at,
                location_id,
                is_active
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
             RETURNING *`,
            [
                emergency_id ?? null,
                title,
                message,
                alert_type ?? null,
                severity,
                expires_at ?? null,
                location_id ?? null
            ]
        );

        res.status(201).json({
            message: "Alert created successfully.",
            alert: result.rows[0]
        });

    } catch (error) {
        console.error("Create alert error:", error);

        res.status(500).json({
            message: "Server error while creating alert."
        });
    }
};

// ======================================
// 4. DEACTIVATE AN ALERT
// ======================================

const deactivateAlert = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `UPDATE alerts
             SET is_active = FALSE
             WHERE alert_id = $1
             RETURNING *`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Alert not found."
            });
        }

        res.status(200).json({
            message: "Alert deactivated successfully.",
            alert: result.rows[0]
        });

    } catch (error) {
        console.error("Deactivate alert error:", error);

        res.status(500).json({
            message: "Server error while deactivating alert."
        });
    }
};

// ======================================
// 5. INGEST OFFICIAL SACHET ALERTS
// ======================================

const ingestSachetAlerts = async (req, res) => {
    try {
        const result = await runSachetIngestion();

        res.status(200).json({
            message: "SACHET alert ingestion completed.",
            summary: result
        });

    } catch (error) {
        console.error(
            "SACHET ingestion controller error:",
            error
        );

        res.status(500).json({
            message: "SACHET alert ingestion failed.",
            error: error.message
        });
    }
};

// ======================================
// 6. INGEST GNEWS ARTICLES
// ======================================

const ingestGNewsAlerts = async (req, res) => {
    try {
        const result = await runGNewsIngestion();

        res.status(200).json({
            message: "GNews ingestion completed.",
            summary: result
        });

    } catch (error) {
        console.error(
            "GNews ingestion controller error:",
            error
        );

        res.status(500).json({
            message: "GNews ingestion failed.",
            error: error.message
        });
    }
};

// ======================================
// EXPORT ALL CONTROLLER FUNCTIONS
// ======================================

module.exports = {
    getAllAlerts,
    getAlertById,
    createAlert,
    deactivateAlert,
    ingestSachetAlerts,
    ingestGNewsAlerts
};
