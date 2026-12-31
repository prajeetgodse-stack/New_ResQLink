const pool = require("../config/database");


// =====================================================
// 1. GET ALL RESCUE TEAMS
// =====================================================

const getRescueTeams = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                rt.team_id,
                rt.team_name,
                rt.team_type,
                rt.contact_number,
                rt.status,
                l.area_name,
                l.city,
                latest.latitude,
                latest.longitude,
                latest.recorded_at
            FROM rescue_teams rt

            LEFT JOIN locations l
                ON rt.location_id = l.location_id

            LEFT JOIN LATERAL (
                SELECT
                    latitude,
                    longitude,
                    recorded_at
                FROM team_locations
                WHERE team_id = rt.team_id
                ORDER BY recorded_at DESC
                LIMIT 1
            ) latest ON TRUE

            ORDER BY rt.team_id;
        `);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Error fetching rescue teams:", error);

        res.status(500).json({
            message: "Failed to fetch rescue teams."
        });
    }
};


// =====================================================
// 2. UPDATE RESCUE TEAM LOCATION
// =====================================================

const updateTeamLocation = async (req, res) => {
    try {
        const teamId = req.params.id;
        const { latitude, longitude } = req.body;

        // Validate coordinates
        if (latitude === undefined || longitude === undefined) {
            return res.status(400).json({
                message: "Latitude and longitude are required."
            });
        }

        if (
            typeof latitude !== "number" ||
            typeof longitude !== "number"
        ) {
            return res.status(400).json({
                message: "Latitude and longitude must be numbers."
            });
        }

        if (latitude < -90 || latitude > 90) {
            return res.status(400).json({
                message: "Latitude must be between -90 and 90."
            });
        }

        if (longitude < -180 || longitude > 180) {
            return res.status(400).json({
                message: "Longitude must be between -180 and 180."
            });
        }

        // Check whether team exists
        const teamResult = await pool.query(
            `SELECT
                team_id,
                team_name,
                status
             FROM rescue_teams
             WHERE team_id = $1::INTEGER`,
            [teamId]
        );

        if (teamResult.rows.length === 0) {
            return res.status(404).json({
                message: "Rescue team not found."
            });
        }

        // Insert new location
        const locationResult = await pool.query(
            `INSERT INTO team_locations
                (team_id, latitude, longitude)
             VALUES
                ($1::INTEGER, $2, $3)
             RETURNING
                team_location_id,
                team_id,
                latitude,
                longitude,
                recorded_at`,
            [
                teamId,
                latitude,
                longitude
            ]
        );

        res.status(200).json({
            message: "Rescue team location updated successfully.",
            location: locationResult.rows[0]
        });

    } catch (error) {
        console.error(
            "Error updating rescue team location:",
            error
        );

        res.status(500).json({
            message: "Failed to update rescue team location."
        });
    }
};


// =====================================================
// 3. GET LATEST LOCATION OF A RESCUE TEAM
// =====================================================

const getTeamLocation = async (req, res) => {
    try {
        const teamId = req.params.id;

        // Check whether team exists
        const teamResult = await pool.query(
            `SELECT
                team_id,
                team_name,
                team_type,
                status
             FROM rescue_teams
             WHERE team_id = $1::INTEGER`,
            [teamId]
        );

        if (teamResult.rows.length === 0) {
            return res.status(404).json({
                message: "Rescue team not found."
            });
        }

        // Get latest location
        const locationResult = await pool.query(
            `SELECT
                team_location_id,
                team_id,
                latitude,
                longitude,
                recorded_at
             FROM team_locations
             WHERE team_id = $1::INTEGER
             ORDER BY recorded_at DESC
             LIMIT 1`,
            [teamId]
        );

        if (locationResult.rows.length === 0) {
            return res.status(404).json({
                message: "No location data available for this rescue team."
            });
        }

        res.status(200).json({
            team: teamResult.rows[0],
            location: locationResult.rows[0]
        });

    } catch (error) {
        console.error(
            "Error fetching rescue team location:",
            error
        );

        res.status(500).json({
            message: "Failed to fetch rescue team location."
        });
    }
};


// =====================================================
// 4. GET LOCATION HISTORY OF A RESCUE TEAM
// =====================================================

const getTeamLocationHistory = async (req, res) => {
    try {
        const teamId = req.params.id;

        // Check whether team exists
        const teamResult = await pool.query(
            `SELECT
                team_id,
                team_name,
                team_type,
                status
             FROM rescue_teams
             WHERE team_id = $1::INTEGER`,
            [teamId]
        );

        if (teamResult.rows.length === 0) {
            return res.status(404).json({
                message: "Rescue team not found."
            });
        }

        const team = teamResult.rows[0];

        // Get complete location history
        const locationResult = await pool.query(
            `SELECT
                team_location_id,
                team_id,
                latitude,
                longitude,
                recorded_at
             FROM team_locations
             WHERE team_id = $1::INTEGER
             ORDER BY recorded_at DESC`,
            [teamId]
        );

        if (locationResult.rows.length === 0) {
            return res.status(404).json({
                message:
                    "No location history available for this rescue team."
            });
        }

        res.status(200).json({
            team: {
                team_id: team.team_id,
                team_name: team.team_name,
                team_type: team.team_type,
                status: team.status
            },
            location_history: locationResult.rows
        });

    } catch (error) {
        console.error(
            "Error fetching rescue team location history:",
            error
        );

        res.status(500).json({
            message:
                "Failed to fetch rescue team location history."
        });
    }
};


// =====================================================
// 5. FIND NEARBY AVAILABLE RESCUE TEAMS
// =====================================================

const getNearbyRescueTeams = async (req, res) => {
    try {
        const emergencyId = req.params.emergencyId;

        // -------------------------------------------------
        // Get emergency location
        // -------------------------------------------------

        const emergencyResult = await pool.query(
            `SELECT
                e.emergency_id,
                e.title,
                l.area_name,
                l.city,
                l.latitude,
                l.longitude
             FROM emergencies e
             JOIN locations l
                ON e.location_id = l.location_id
             WHERE e.emergency_id = $1::INTEGER`,
            [emergencyId]
        );

        if (emergencyResult.rows.length === 0) {
            return res.status(404).json({
                message: "Emergency not found."
            });
        }

        const emergency = emergencyResult.rows[0];


        // -------------------------------------------------
        // Find available teams and calculate distance
        // -------------------------------------------------

        const teamResult = await pool.query(
            `SELECT
                rt.team_id,
                rt.team_name,
                rt.team_type,
                rt.status,
                latest.latitude,
                latest.longitude,

                ROUND(
                    (
                        6371 * 2 * ASIN(
                            SQRT(
                                POWER(
                                    SIN(
                                        RADIANS(
                                            latest.latitude - $1::NUMERIC
                                        ) / 2
                                    ),
                                    2
                                )
                                +
                                COS(
                                    RADIANS($1::NUMERIC)
                                )
                                *
                                COS(
                                    RADIANS(latest.latitude)
                                )
                                *
                                POWER(
                                    SIN(
                                        RADIANS(
                                            latest.longitude - $2::NUMERIC
                                        ) / 2
                                    ),
                                    2
                                )
                            )
                        )
                    )::NUMERIC,
                    2
                ) AS distance_km

             FROM rescue_teams rt

             JOIN LATERAL (
                SELECT
                    latitude,
                    longitude
                FROM team_locations
                WHERE team_id = rt.team_id
                ORDER BY recorded_at DESC
                LIMIT 1
             ) latest ON TRUE

             WHERE rt.status = 'Available'

             ORDER BY distance_km ASC;`,
            [
                emergency.latitude,
                emergency.longitude
            ]
        );


        // -------------------------------------------------
        // Send response
        // -------------------------------------------------

        res.status(200).json({
            emergency: {
                emergency_id: emergency.emergency_id,
                title: emergency.title,
                area: emergency.area_name,
                city: emergency.city,
                latitude: emergency.latitude,
                longitude: emergency.longitude
            },

            nearby_teams: teamResult.rows
        });

    } catch (error) {
        console.error(
            "Error finding nearby rescue teams:",
            error
        );

        res.status(500).json({
            message:
                "Failed to find nearby rescue teams."
        });
    }
};


// =====================================================
// EXPORT ALL CONTROLLER FUNCTIONS
// =====================================================

module.exports = {
    getRescueTeams,
    updateTeamLocation,
    getTeamLocation,
    getTeamLocationHistory,
    getNearbyRescueTeams
};

