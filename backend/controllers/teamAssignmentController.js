const pool = require("../config/database");

// ======================================
// ASSIGN RESCUE TEAM TO EMERGENCY
// Administrator only
// Rule: One active team per emergency
// ======================================

const assignRescueTeam = async (req, res) => {
    const client = await pool.connect();

    try {
        const { team_id, emergency_id } = req.body;

        if (!team_id || !emergency_id) {
            return res.status(400).json({
                message: "Team ID and Emergency ID are required."
            });
        }

        await client.query("BEGIN");

        // CHECK EMERGENCY
        const emergencyResult = await client.query(
            `SELECT
                emergency_id,
                title,
                status,
                severity
             FROM emergencies
             WHERE emergency_id = $1
             FOR UPDATE`,
            [emergency_id]
        );

        if (emergencyResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Emergency not found."
            });
        }

        const emergency = emergencyResult.rows[0];

        if (emergency.status !== "Active") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message:
                    `Emergency cannot be assigned because its status is ${emergency.status}.`
            });
        }

        // ONE ACTIVE TEAM PER EMERGENCY
        const existingAssignmentResult = await client.query(
            `SELECT
                ta.assignment_id,
                ta.team_id,
                rt.team_name,
                ta.status
             FROM team_assignments ta
             JOIN rescue_teams rt
                ON ta.team_id = rt.team_id
             WHERE ta.emergency_id = $1
               AND ta.status IN (
                   'Assigned',
                   'En Route',
                   'On Scene',
                   'Rescuing'
               )
             LIMIT 1
             FOR UPDATE OF ta`,
            [emergency_id]
        );

        if (existingAssignmentResult.rows.length > 0) {
            await client.query("ROLLBACK");

            return res.status(409).json({
                message:
                    "This emergency already has an active rescue team assigned.",
                assignment: existingAssignmentResult.rows[0]
            });
        }

        // CHECK RESCUE TEAM
        const teamResult = await client.query(
            `SELECT
                team_id,
                team_name,
                team_type,
                status
             FROM rescue_teams
             WHERE team_id = $1
             FOR UPDATE`,
            [team_id]
        );

        if (teamResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Rescue team not found."
            });
        }

        const team = teamResult.rows[0];

        if (team.status !== "Available") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message:
                    `Rescue team cannot be assigned because its status is ${team.status}.`
            });
        }

        // CREATE ASSIGNMENT
        const assignmentResult = await client.query(
            `INSERT INTO team_assignments
                (team_id, emergency_id, status)
             VALUES
                ($1, $2, 'Assigned')
             RETURNING
                assignment_id,
                team_id,
                emergency_id,
                assigned_at,
                status`,
            [team_id, emergency_id]
        );

        // UPDATE TEAM STATUS
        await client.query(
            `UPDATE rescue_teams
             SET status = 'Assigned'
             WHERE team_id = $1`,
            [team_id]
        );

        await client.query("COMMIT");

        res.status(201).json({
            message: "Rescue team assigned successfully.",

            assignment: assignmentResult.rows[0],

            team: {
                team_id: team.team_id,
                team_name: team.team_name,
                status: "Assigned"
            },

            emergency: {
                emergency_id: emergency.emergency_id,
                title: emergency.title,
                severity: emergency.severity,
                status: emergency.status
            }
        });

    } catch (error) {

        await client.query("ROLLBACK");

        console.error("Error assigning rescue team:", error);

        res.status(500).json({
            message: "Failed to assign rescue team."
        });

    } finally {
        client.release();
    }
};


// ======================================
// UPDATE RESCUE TEAM ASSIGNMENT STATUS
// Administrator only
// ======================================

const updateAssignmentStatus = async (req, res) => {
    const client = await pool.connect();

    try {
        const assignmentId = req.params.id;
        const { status } = req.body;

        const allowedStatuses = [
            "Assigned",
            "En Route",
            "On Scene",
            "Rescuing",
            "Completed",
            "Cancelled"
        ];

        if (!status || !allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid status."
            });
        }

        await client.query("BEGIN");

        // GET ASSIGNMENT
        const assignmentResult = await client.query(
            `SELECT
                ta.assignment_id,
                ta.team_id,
                ta.emergency_id,
                ta.status,
                rt.team_name
             FROM team_assignments ta
             JOIN rescue_teams rt
                ON ta.team_id = rt.team_id
             WHERE ta.assignment_id = $1::INTEGER
             FOR UPDATE`,
            [assignmentId]
        );

        if (assignmentResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Assignment not found."
            });
        }

        const assignment = assignmentResult.rows[0];
        const currentStatus = assignment.status;

        // PREVENT CHANGES AFTER COMPLETION
        if (
            currentStatus === "Completed" ||
            currentStatus === "Cancelled"
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message:
                    `Assignment is already ${currentStatus}.`
            });
        }

        // VALID STATUS TRANSITIONS
        const validTransitions = {
            "Assigned": [
                "En Route",
                "Cancelled"
            ],

            "En Route": [
                "On Scene",
                "Cancelled"
            ],

            "On Scene": [
                "Rescuing",
                "Cancelled"
            ],

            "Rescuing": [
                "Completed",
                "Cancelled"
            ]
        };

        if (
            !validTransitions[currentStatus] ||
            !validTransitions[currentStatus].includes(status)
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message:
                    `Invalid status transition from ${currentStatus} to ${status}.`
            });
        }

        // UPDATE ASSIGNMENT STATUS
        const updateResult = await client.query(
            `UPDATE team_assignments
             SET
                status = $1::VARCHAR,
                completed_at = CASE
                    WHEN $1::VARCHAR IN ('Completed', 'Cancelled')
                    THEN CURRENT_TIMESTAMP
                    ELSE completed_at
                END
             WHERE assignment_id = $2::INTEGER
             RETURNING
                assignment_id,
                team_id,
                emergency_id,
                assigned_at,
                status,
                completed_at`,
            [status, assignmentId]
        );

        // MAKE TEAM AVAILABLE
        if (
            status === "Completed" ||
            status === "Cancelled"
        ) {
            await client.query(
                `UPDATE rescue_teams
                 SET status = 'Available'
                 WHERE team_id = $1::INTEGER`,
                [assignment.team_id]
            );
        }

        await client.query("COMMIT");

        res.status(200).json({
            message:
                "Assignment status updated successfully.",

            assignment: updateResult.rows[0],

            team: {
                team_id: assignment.team_id,
                team_name: assignment.team_name,
                status:
                    status === "Completed" ||
                    status === "Cancelled"
                        ? "Available"
                        : "Assigned"
            }
        });

    } catch (error) {

        await client.query("ROLLBACK");

        console.error(
            "Error updating assignment status:",
            error
        );

        res.status(500).json({
            message:
                "Failed to update assignment status."
        });

    } finally {
        client.release();
    }
};


// ======================================
// GET ALL RESCUE ASSIGNMENTS
// Administrator only
// ======================================

const getAllAssignments = async (req, res) => {
    try {

        const result = await pool.query(
            `SELECT
                ta.assignment_id,

                rt.team_id,
                rt.team_name,
                rt.team_type,
                rt.status AS team_status,

                e.emergency_id,
                e.title AS emergency_title,
                et.type_name AS emergency_type,
                e.severity AS emergency_severity,
                e.status AS emergency_status,

                l.location_id,
                l.area_name,
                l.city,
                l.state,
                l.latitude,
                l.longitude,

                ta.status AS assignment_status,
                ta.assigned_at,
                ta.completed_at

             FROM team_assignments ta

             JOIN rescue_teams rt
                ON ta.team_id = rt.team_id

             JOIN emergencies e
                ON ta.emergency_id = e.emergency_id

             JOIN emergency_types et
                ON e.emergency_type_id = et.emergency_type_id

             JOIN locations l
                ON e.location_id = l.location_id

             ORDER BY ta.assigned_at DESC`
        );

        res.status(200).json(result.rows);

    } catch (error) {

        console.error(
            "Error fetching rescue assignments:",
            error
        );

        res.status(500).json({
            message: "Failed to fetch rescue assignments."
        });
    }
};


// ======================================
// GET RESCUE ASSIGNMENT BY ID
// Administrator only
// ======================================

const getAssignmentById = async (req, res) => {
    try {

        const assignmentId = req.params.id;

        const result = await pool.query(
            `SELECT
                ta.assignment_id,

                rt.team_id,
                rt.team_name,
                rt.team_type,
                rt.contact_number,
                rt.status AS team_status,

                e.emergency_id,
                e.title AS emergency_title,
                e.description AS emergency_description,
                et.type_name AS emergency_type,
                et.category AS emergency_category,
                e.severity AS emergency_severity,
                e.status AS emergency_status,
                e.verified,

                l.location_id,
                l.area_name,
                l.city,
                l.state,
                l.latitude,
                l.longitude,

                ta.status AS assignment_status,
                ta.assigned_at,
                ta.completed_at

             FROM team_assignments ta

             JOIN rescue_teams rt
                ON ta.team_id = rt.team_id

             JOIN emergencies e
                ON ta.emergency_id = e.emergency_id

             JOIN emergency_types et
                ON e.emergency_type_id = et.emergency_type_id

             JOIN locations l
                ON e.location_id = l.location_id

             WHERE ta.assignment_id = $1::INTEGER`,
            [assignmentId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Assignment not found."
            });
        }

        res.status(200).json(result.rows[0]);

    } catch (error) {

        console.error(
            "Error fetching assignment:",
            error
        );

        res.status(500).json({
            message: "Failed to fetch assignment."
        });
    }
};


// ======================================
// GET ACTIVE RESCUE ASSIGNMENTS
// Administrator only
// ======================================

const getActiveAssignments = async (req, res) => {
    try {

        const result = await pool.query(
            `SELECT
                ta.assignment_id,

                -- Rescue team details
                rt.team_id,
                rt.team_name,
                rt.team_type,
                rt.contact_number,
                rt.status AS team_status,

                -- Emergency details
                e.emergency_id,
                e.title AS emergency_title,
                et.type_name AS emergency_type,
                et.category AS emergency_category,
                e.severity AS emergency_severity,
                e.status AS emergency_status,

                -- Location details
                l.location_id,
                l.area_name,
                l.city,
                l.state,
                l.latitude,
                l.longitude,

                -- Assignment details
                ta.status AS assignment_status,
                ta.assigned_at

             FROM team_assignments ta

             JOIN rescue_teams rt
                ON ta.team_id = rt.team_id

             JOIN emergencies e
                ON ta.emergency_id = e.emergency_id

             JOIN emergency_types et
                ON e.emergency_type_id = et.emergency_type_id

             JOIN locations l
                ON e.location_id = l.location_id

             WHERE ta.status IN (
                 'Assigned',
                 'En Route',
                 'On Scene',
                 'Rescuing'
             )

             ORDER BY ta.assigned_at DESC`
        );

        res.status(200).json(result.rows);

    } catch (error) {

        console.error(
            "Error fetching active assignments:",
            error
        );

        res.status(500).json({
            message: "Failed to fetch active assignments."
        });
    }
};


// ======================================
// EXPORT CONTROLLERS
// ======================================
// =====================================================
// GET PEOPLE FOR A TEAM ASSIGNMENT
// =====================================================

const getAssignmentPeople = async (req, res) => {
    try {
        const assignmentId = req.params.id;

        // -------------------------------------------------
        // Get assignment details
        // -------------------------------------------------

        const assignmentResult = await pool.query(
            `SELECT
                ta.assignment_id,
                ta.team_id,
                rt.team_name,
                ta.emergency_id,
                e.title AS emergency,
                ta.status AS assignment_status
             FROM team_assignments ta
             JOIN rescue_teams rt
                ON ta.team_id = rt.team_id
             JOIN emergencies e
                ON ta.emergency_id = e.emergency_id
             WHERE ta.assignment_id = $1::INTEGER`,
            [assignmentId]
        );

        if (assignmentResult.rows.length === 0) {
            return res.status(404).json({
                message: "Assignment not found."
            });
        }

        const assignment = assignmentResult.rows[0];

        // -------------------------------------------------
        // Get people connected to the emergency
        // -------------------------------------------------

        const peopleResult = await pool.query(
            `SELECT
                p.person_id,
                p.name,
                p.age,
                p.gender,
                p.phone,
                p.condition,
                p.rescue_status,
                p.location_id,
                l.area_name,
                l.city
             FROM people p
             LEFT JOIN locations l
                ON p.location_id = l.location_id
             WHERE p.emergency_id = $1::INTEGER
             ORDER BY
                CASE p.condition
                    WHEN 'Critical' THEN 1
                    WHEN 'Injured' THEN 2
                    WHEN 'Missing' THEN 3
                    WHEN 'Stable' THEN 4
                    WHEN 'Rescued' THEN 5
                    WHEN 'Deceased' THEN 6
                    ELSE 7
                END,
                p.person_id`,
            [assignment.emergency_id]
        );

        // -------------------------------------------------
        // Return assignment + people
        // -------------------------------------------------

        res.status(200).json({
            assignment: {
                assignment_id: assignment.assignment_id,
                team_id: assignment.team_id,
                team_name: assignment.team_name,
                emergency_id: assignment.emergency_id,
                emergency: assignment.emergency,
                assignment_status: assignment.assignment_status
            },
            people: peopleResult.rows
        });

    } catch (error) {
        console.error(
            "Error fetching people for assignment:",
            error
        );

        res.status(500).json({
            message:
                "Failed to fetch people for team assignment."
        });
    }
};


module.exports = {
    assignRescueTeam,
    updateAssignmentStatus,
    getAllAssignments,
    getAssignmentById,
    getActiveAssignments,
    getAssignmentPeople
};

