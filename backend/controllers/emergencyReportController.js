
const pool = require("../config/database");

// ======================================
// HELPER: GET EMERGENCY TYPE ID
// ======================================

const getEmergencyTypeId = async (emergencyType) => {
    let query;

    if (emergencyType === "Fire") {
        query = `
            SELECT emergency_type_id
            FROM emergency_types
            WHERE LOWER(type_name) LIKE '%building fire%'
            ORDER BY emergency_type_id ASC
            LIMIT 1
        `;
    } else if (emergencyType === "Flood") {
        query = `
            SELECT emergency_type_id
            FROM emergency_types
            WHERE LOWER(type_name) = 'flood'
            ORDER BY emergency_type_id ASC
            LIMIT 1
        `;
    } else {
        query = `
            SELECT emergency_type_id
            FROM emergency_types
            WHERE LOWER(type_name) = 'other'
            ORDER BY emergency_type_id ASC
            LIMIT 1
        `;
    }

    const result = await pool.query(query);

    return result.rows[0]?.emergency_type_id || null;
};


// ======================================
// HELPER: FIND NEAREST LOCATION USING GPS
// ======================================

const findNearestLocation = async (latitude, longitude) => {
    const result = await pool.query(
        `
        SELECT
            location_id,
            area_name,
            city,
            state,
            (
                6371 * ACOS(
                    LEAST(1, GREATEST(-1,
                        COS(RADIANS($1))
                        * COS(RADIANS(latitude))
                        * COS(RADIANS(longitude) - RADIANS($2))
                        + SIN(RADIANS($1))
                        * SIN(RADIANS(latitude))
                    ))
                )
            ) AS distance_km
        FROM locations
        WHERE state = 'Maharashtra'
          AND latitude IS NOT NULL
          AND longitude IS NOT NULL
        ORDER BY distance_km ASC
        LIMIT 1;
        `,
        [latitude, longitude]
    );

    return result.rows[0] || null;
};


// ======================================
// CREATE EMERGENCY REPORT
// Citizen only
// ======================================

const createEmergencyReport = async (req, res) => {
    try {
        const {
            emergency_type,
            other_emergency_type,
            people_affected,
            people_status,
            severity,
            is_ongoing,
            accessibility,
            latitude,
            longitude,
            location_id
        } = req.body;

        // 1. Validate emergency type

        const allowedTypes = [
            "Fire",
            "Flood",
            "Other"
        ];

        if (!allowedTypes.includes(emergency_type)) {
            return res.status(400).json({
                message: "Select Fire, Flood or Other."
            });
        }

        // 2. Validate Other emergency explanation

        let customEmergencyType = null;

        if (emergency_type === "Other") {
            if (
                typeof other_emergency_type !== "string" ||
                !other_emergency_type.trim() ||
                other_emergency_type.trim().length > 100 ||
                /[\r\n]/.test(other_emergency_type)
            ) {
                return res.status(400).json({
                    message: "Please specify the other emergency in one line (maximum 100 characters)."
                });
            }

            customEmergencyType = other_emergency_type.trim();
        }

        // 3. Validate remaining answers

        if (
            typeof people_affected !== "string" ||
            !people_affected.trim() ||
            typeof people_status !== "string" ||
            !people_status.trim() ||
            typeof accessibility !== "string" ||
            !accessibility.trim() ||
            typeof is_ongoing !== "boolean"
        ) {
            return res.status(400).json({
                message: "Please complete all emergency questions."
            });
        }

        const allowedSeverities = [
            "Low",
            "Medium",
            "High",
            "Critical"
        ];

        if (!allowedSeverities.includes(severity)) {
            return res.status(400).json({
                message: "Invalid severity. Select Low, Medium, High or Critical."
            });
        }

        // 4. Validate location input

        const hasLatitude =
            latitude !== undefined && latitude !== null;

        const hasLongitude =
            longitude !== undefined && longitude !== null;

        if (hasLatitude !== hasLongitude) {
            return res.status(400).json({
                message: "Both latitude and longitude are required for GPS location."
            });
        }

        let selectedLocation;
        let locationSource;

        // GPS location

        if (hasLatitude && hasLongitude) {
            const lat = Number(latitude);
            const lng = Number(longitude);

            if (
                !Number.isFinite(lat) ||
                !Number.isFinite(lng) ||
                lat < -90 ||
                lat > 90 ||
                lng < -180 ||
                lng > 180
            ) {
                return res.status(400).json({
                    message: "Invalid GPS coordinates."
                });
            }

            selectedLocation = await findNearestLocation(lat, lng);

            if (!selectedLocation) {
                return res.status(400).json({
                    message: "No matching Maharashtra location found. Please select an area manually."
                });
            }

            locationSource = "GPS";
        }

        // Manual location selection

        else if (location_id !== undefined && location_id !== null) {
            const manualLocation = await pool.query(
                `
                SELECT
                    location_id,
                    area_name,
                    city,
                    state
                FROM locations
                WHERE location_id = $1
                  AND LOWER(state) = 'maharashtra'
                `,
                [location_id]
            );

            if (manualLocation.rows.length === 0) {
                return res.status(400).json({
                    message: "Please select a valid Maharashtra location."
                });
            }

            selectedLocation = manualLocation.rows[0];
            locationSource = "Manual";
        }

        // No location supplied

        else {
            return res.status(400).json({
                message: "Please share your GPS location or select an area manually."
            });
        }

        // 5. Get emergency type ID

        const emergencyTypeId = await getEmergencyTypeId(
            emergency_type
        );

        if (!emergencyTypeId) {
            return res.status(500).json({
                message: "Emergency type is not configured in the database."
            });
        }

        // 6. Generate description automatically

        const description =
            emergency_type === "Other"
                ? `Other emergency: ${customEmergencyType}`
                : `${emergency_type} emergency reported by citizen`;

        // 7. Store questionnaire answers in JSONB

        const reportDetails = {
            emergency_type: emergency_type,
            other_emergency_type: customEmergencyType,
            people_affected: people_affected.trim(),
            people_status: people_status.trim(),
            severity: severity,
            is_ongoing: is_ongoing,
            accessibility: accessibility.trim(),

            location_source: locationSource,

            latitude: hasLatitude
                ? Number(latitude)
                : null,

            longitude: hasLongitude
                ? Number(longitude)
                : null,

            matched_area: selectedLocation.area_name,
            matched_city: selectedLocation.city
        };

        // 8. Get citizen ID from authenticated JWT

        const reported_by = req.user.user_id;

        // 9. Insert emergency report

        const result = await pool.query(
            `
            INSERT INTO emergency_reports
            (
                reported_by,
                emergency_type_id,
                location_id,
                description,
                report_details
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING
                report_id,
                reported_by,
                emergency_type_id,
                location_id,
                description,
                report_details,
                reported_at,
                status
            `,
            [
                reported_by,
                emergencyTypeId,
                selectedLocation.location_id,
                description,
                reportDetails
            ]
        );

        return res.status(201).json({
            message: "Emergency report submitted successfully.",
            report: result.rows[0]
        });

    } catch (error) {
        console.error("Error creating emergency report:", error);

        return res.status(500).json({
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
        const result = await pool.query(
            `
            SELECT
                er.report_id,
                u.name AS reported_by,
                et.type_name,
                et.category,
                l.area_name,
                l.city,
                l.state,
                l.latitude,
                l.longitude,
                er.description,
                er.report_details,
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
            `
        );

        return res.status(200).json(result.rows);

    } catch (error) {
        console.error("Error fetching emergency reports:", error);

        return res.status(500).json({
            message: "Failed to fetch emergency reports."
        });
    }
};


// ======================================
// GET MY EMERGENCY REPORTS
// Citizen only
// ======================================

const getMyEmergencyReports = async (req, res) => {
    try {
        const citizenId = req.user.user_id;

        const result = await pool.query(
            `
            SELECT
                er.report_id,
                er.reported_by,
                et.type_name,
                et.category,
                l.area_name,
                l.city,
                l.state,
                er.description,
                er.report_details,
                er.reported_at,
                er.status

            FROM emergency_reports er

            JOIN emergency_types et
                ON er.emergency_type_id = et.emergency_type_id

            JOIN locations l
                ON er.location_id = l.location_id

            WHERE er.reported_by = $1

            ORDER BY er.reported_at DESC;
            `,
            [citizenId]
        );

        return res.status(200).json({
            message: "Your emergency reports fetched successfully.",
            total_reports: result.rows.length,
            reports: result.rows
        });

    } catch (error) {
        console.error("Error fetching citizen reports:", error);

        return res.status(500).json({
            message: "Failed to fetch your emergency reports."
        });
    }
};


// ======================================
// MARK REPORT AS UNDER REVIEW
// Administrator only
// ======================================

const reviewEmergencyReport = async (req, res) => {
    try {
        const reportId = req.params.id;

        const result = await pool.query(
            `
            UPDATE emergency_reports
            SET status = 'Under Review'
            WHERE report_id = $1
              AND status = 'Pending'
            RETURNING
                report_id,
                status;
            `,
            [reportId]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({
                message: "Report not found or is not in Pending status."
            });
        }

        return res.status(200).json({
            message: "Emergency report marked as Under Review.",
            report: result.rows[0]
        });

    } catch (error) {
        console.error("Error reviewing emergency report:", error);

        return res.status(500).json({
            message: "Failed to update report status."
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
        const reportId = req.params.id;
        const { severity } = req.body;

        const allowedSeverities = [
            "Low",
            "Medium",
            "High",
            "Critical"
        ];

        if (!severity || !allowedSeverities.includes(severity)) {
            return res.status(400).json({
                message: "Valid severity is required: Low, Medium, High or Critical."
            });
        }

        await client.query("BEGIN");

        // Find report

        const reportResult = await client.query(
            `
            SELECT
                report_id,
                reported_by,
                emergency_type_id,
                location_id,
                description,
                status
            FROM emergency_reports
            WHERE report_id = $1
            FOR UPDATE;
            `,
            [reportId]
        );

        if (reportResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Emergency report not found."
            });
        }

        const report = reportResult.rows[0];

        if (
            report.status !== "Pending" &&
            report.status !== "Under Review"
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: `Report cannot be confirmed because its current status is ${report.status}.`
            });
        }

        // Get emergency type

        const typeResult = await client.query(
            `
            SELECT
                type_name,
                category
            FROM emergency_types
            WHERE emergency_type_id = $1;
            `,
            [report.emergency_type_id]
        );

        if (typeResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: "Emergency type not found."
            });
        }

        const emergencyType = typeResult.rows[0].type_name;

        // Create actual emergency

        const emergencyResult = await client.query(
            `
            INSERT INTO emergencies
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
                reported_at;
            `,
            [
                report.emergency_type_id,
                `${emergencyType} reported by citizen`,
                report.description,
                severity,
                report.location_id,
                report.reported_by
            ]
        );

        const emergency = emergencyResult.rows[0];

        // Update report status

        await client.query(
            `
            UPDATE emergency_reports
            SET status = 'Confirmed'
            WHERE report_id = $1;
            `,
            [reportId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Emergency report confirmed successfully.",
            emergency: emergency
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Error confirming emergency report:", error);

        return res.status(500).json({
            message: "Failed to confirm emergency report."
        });

    } finally {
        client.release();
    }
};


// ======================================
// REJECT EMERGENCY REPORT
// Administrator only
// ======================================

const rejectEmergencyReport = async (req, res) => {
    try {
        const reportId = req.params.id;

        const result = await pool.query(
            `
            UPDATE emergency_reports
            SET status = 'Rejected'
            WHERE report_id = $1
              AND status IN ('Pending', 'Under Review')
            RETURNING
                report_id,
                status;
            `,
            [reportId]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({
                message: "Report not found or cannot be rejected in its current status."
            });
        }

        return res.status(200).json({
            message: "Emergency report rejected successfully.",
            report: result.rows[0]
        });

    } catch (error) {
        console.error("Error rejecting emergency report:", error);

        return res.status(500).json({
            message: "Failed to reject emergency report."
        });
    }
};


// ======================================
// EXPORT CONTROLLERS
// ======================================

module.exports = {
    createEmergencyReport,
    getEmergencyReports,
    getMyEmergencyReports,
    reviewEmergencyReport,
    confirmEmergencyReport,
    rejectEmergencyReport
};

