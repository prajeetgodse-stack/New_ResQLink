const pool = require("../config/database");


// =====================================================
// 1. GET ALL PEOPLE
// =====================================================

const getPeople = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                p.person_id,
                p.name,
                p.age,
                p.gender,
                p.phone,
                p.emergency_id,
                e.title AS emergency,
                p.location_id,
                l.area_name,
                l.city,
                p.condition,
                p.rescue_status,
                p.created_at
            FROM people p
            LEFT JOIN emergencies e
                ON p.emergency_id = e.emergency_id
            LEFT JOIN locations l
                ON p.location_id = l.location_id
            ORDER BY p.person_id;
        `);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Error fetching people:", error);

        res.status(500).json({
            message: "Failed to fetch people."
        });
    }
};


// =====================================================
// 2. GET PERSON BY ID
// =====================================================

const getPersonById = async (req, res) => {
    try {
        const personId = req.params.id;

        const result = await pool.query(
            `SELECT
                p.person_id,
                p.name,
                p.age,
                p.gender,
                p.phone,
                p.emergency_id,
                e.title AS emergency,
                p.location_id,
                l.area_name,
                l.city,
                l.state,
                l.latitude,
                l.longitude,
                p.condition,
                p.rescue_status,
                p.created_at
             FROM people p
             LEFT JOIN emergencies e
                ON p.emergency_id = e.emergency_id
             LEFT JOIN locations l
                ON p.location_id = l.location_id
             WHERE p.person_id = $1::INTEGER`,
            [personId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Person not found."
            });
        }

        res.status(200).json(result.rows[0]);

    } catch (error) {
        console.error("Error fetching person:", error);

        res.status(500).json({
            message: "Failed to fetch person."
        });
    }
};


// =====================================================
// 3. CREATE A NEW PERSON
// =====================================================

const createPerson = async (req, res) => {
    try {
        const {
            name,
            age,
            gender,
            phone,
            emergency_id,
            location_id,
            condition
        } = req.body;


        // -------------------------------------------------
        // Validate required fields
        // -------------------------------------------------

        if (
            !name ||
            emergency_id === undefined ||
            location_id === undefined ||
            !condition
        ) {
            return res.status(400).json({
                message:
                    "Name, emergency_id, location_id and condition are required."
            });
        }


        // -------------------------------------------------
        // Validate condition
        // -------------------------------------------------

        const validConditions = [
            "Stable",
            "Injured",
            "Critical",
            "Missing",
            "Rescued",
            "Deceased"
        ];

        if (!validConditions.includes(condition)) {
            return res.status(400).json({
                message:
                    "Invalid condition. Allowed values: Stable, Injured, Critical, Missing, Rescued, Deceased."
            });
        }


        // -------------------------------------------------
        // Check emergency exists
        // -------------------------------------------------

        const emergencyResult = await pool.query(
            `SELECT emergency_id
             FROM emergencies
             WHERE emergency_id = $1::INTEGER`,
            [emergency_id]
        );

        if (emergencyResult.rows.length === 0) {
            return res.status(404).json({
                message: "Emergency not found."
            });
        }


        // -------------------------------------------------
        // Check location exists
        // -------------------------------------------------

        const locationResult = await pool.query(
            `SELECT location_id
             FROM locations
             WHERE location_id = $1::INTEGER`,
            [location_id]
        );

        if (locationResult.rows.length === 0) {
            return res.status(404).json({
                message: "Location not found."
            });
        }


        // -------------------------------------------------
        // Insert person
        // -------------------------------------------------

        const result = await pool.query(
            `INSERT INTO people
                (
                    name,
                    age,
                    gender,
                    phone,
                    emergency_id,
                    location_id,
                    condition,
                    rescue_status
                )
             VALUES
                (
                    $1,
                    $2,
                    $3,
                    $4,
                    $5::INTEGER,
                    $6::INTEGER,
                    $7,
                    'Pending'
                )
             RETURNING
                person_id,
                name,
                age,
                gender,
                phone,
                emergency_id,
                location_id,
                condition,
                rescue_status,
                created_at`,
            [
                name,
                age || null,
                gender || null,
                phone || null,
                emergency_id,
                location_id,
                condition
            ]
        );


        // -------------------------------------------------
        // Return created person
        // -------------------------------------------------

        res.status(201).json({
            message: "Person added successfully.",
            person: result.rows[0]
        });

    } catch (error) {
        console.error("Error creating person:", error);

        res.status(500).json({
            message: "Failed to create person."
        });
    }
};


// =====================================================
// EXPORT ALL FUNCTIONS
// =====================================================

// =====================================================
// 4. UPDATE RESCUE STATUS
// =====================================================

const updateRescueStatus = async (req, res) => {
    try {
        const personId = req.params.id;
        const { rescue_status } = req.body;

        // -------------------------------------------------
        // Validate status
        // -------------------------------------------------

        const validStatuses = [
            "Pending",
            "Assigned",
            "Rescued",
            "Hospitalized"
        ];

        if (!validStatuses.includes(rescue_status)) {
            return res.status(400).json({
                message:
                    "Invalid rescue status. Allowed values: Pending, Assigned, Rescued, Hospitalized."
            });
        }


        // -------------------------------------------------
        // Get current status
        // -------------------------------------------------

        const personResult = await pool.query(
            `SELECT
                person_id,
                name,
                rescue_status
             FROM people
             WHERE person_id = $1::INTEGER`,
            [personId]
        );

        if (personResult.rows.length === 0) {
            return res.status(404).json({
                message: "Person not found."
            });
        }

        const person = personResult.rows[0];
        const currentStatus = person.rescue_status;


        // -------------------------------------------------
        // Define valid transitions
        // -------------------------------------------------

        const validTransitions = {
            "Pending": ["Assigned"],
            "Assigned": ["Rescued"],
            "Rescued": ["Hospitalized"],
            "Hospitalized": []
        };


        // -------------------------------------------------
        // Check transition
        // -------------------------------------------------

        if (
            currentStatus !== rescue_status &&
            !validTransitions[currentStatus].includes(rescue_status)
        ) {
            return res.status(400).json({
                message:
                    `Invalid status transition: ${currentStatus} → ${rescue_status}.`
            });
        }


        // -------------------------------------------------
        // Update status
        // -------------------------------------------------

        const result = await pool.query(
            `UPDATE people
             SET rescue_status = $1
             WHERE person_id = $2::INTEGER
             RETURNING
                person_id,
                name,
                rescue_status`,
            [
                rescue_status,
                personId
            ]
        );


        // -------------------------------------------------
        // Send response
        // -------------------------------------------------

        res.status(200).json({
            message: "Rescue status updated successfully.",
            person: result.rows[0]
        });

    } catch (error) {
        console.error(
            "Error updating rescue status:",
            error
        );

        res.status(500).json({
            message: "Failed to update rescue status."
        });
    }
};


module.exports = {
    getPeople,
    getPersonById,
    createPerson,
    updateRescueStatus
};
