
const pool = require("../config/database");

// CREATE A NEW HOSPITAL ADMISSION
const createHospitalAdmission = async (req, res) => {
    const { hospital_id, bed_id, person_id } = req.body;

    // Validate required fields
    if (!hospital_id || !bed_id || !person_id) {
        return res.status(400).json({
            message: "Hospital ID, Bed ID and Person ID are required."
        });
    }

    const hospitalId = Number(hospital_id);
    const bedId = Number(bed_id);
    const personId = Number(person_id);

    if (
        !Number.isInteger(hospitalId) || hospitalId <= 0 ||
        !Number.isInteger(bedId) || bedId <= 0 ||
        !Number.isInteger(personId) || personId <= 0
    ) {
        return res.status(400).json({
            message: "All IDs must be valid positive integers."
        });
    }

    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        // 1. Check and lock the hospital
        const hospitalResult = await client.query(
            `SELECT hospital_id, hospital_name, status
             FROM hospitals
             WHERE hospital_id = $1
             FOR UPDATE`,
            [hospitalId]
        );

        if (hospitalResult.rows.length === 0) {
            throw Object.assign(
                new Error("Hospital not found."),
                { statusCode: 404 }
            );
        }

        const hospital = hospitalResult.rows[0];

        if (!["Operational", "Busy"].includes(hospital.status)) {
            throw Object.assign(
                new Error("Hospital is not accepting admissions."),
                { statusCode: 400 }
            );
        }

        // 2. Check and lock the selected bed
        const bedResult = await client.query(
            `SELECT bed_id, hospital_id, bed_type,
                    total_beds, available_beds
             FROM hospital_beds
             WHERE bed_id = $1
               AND hospital_id = $2
             FOR UPDATE`,
            [bedId, hospitalId]
        );

        if (bedResult.rows.length === 0) {
            throw Object.assign(
                new Error("Bed not found in the selected hospital."),
                { statusCode: 404 }
            );
        }

        const bed = bedResult.rows[0];

        if (bed.available_beds <= 0) {
            throw Object.assign(
                new Error("No beds of this type are currently available."),
                { statusCode: 400 }
            );
        }

        // 3. Check and lock the person
        const personResult = await client.query(
            `SELECT person_id, name, emergency_id, rescue_status
             FROM people
             WHERE person_id = $1
             FOR UPDATE`,
            [personId]
        );

        if (personResult.rows.length === 0) {
            throw Object.assign(
                new Error("Person not found."),
                { statusCode: 404 }
            );
        }

        const person = personResult.rows[0];

        // 4. Prevent duplicate active admissions
        const existingAdmission = await client.query(
            `SELECT admission_id
             FROM hospital_admissions
             WHERE person_id = $1
               AND status = 'Admitted'
               AND discharged_at IS NULL
             LIMIT 1`,
            [personId]
        );

        if (existingAdmission.rows.length > 0) {
            throw Object.assign(
                new Error("This person already has an active hospital admission."),
                { statusCode: 409 }
            );
        }

        // 5. Person must have been rescued first
        if (person.rescue_status !== "Rescued") {
            throw Object.assign(
                new Error("Only rescued persons can be admitted to a hospital."),
                { statusCode: 400 }
            );
        }

        // 6. Create the admission record
        const admissionResult = await client.query(
            `INSERT INTO hospital_admissions
                (hospital_id, bed_id, person_id, emergency_id, status)
             VALUES ($1, $2, $3, $4, 'Admitted')
             RETURNING *`,
            [
                hospitalId,
                bedId,
                personId,
                person.emergency_id
            ]
        );

        // 7. Decrease available bed count
        await client.query(
            `UPDATE hospital_beds
             SET available_beds = available_beds - 1,
                 last_updated = CURRENT_TIMESTAMP
             WHERE bed_id = $1`,
            [bedId]
        );

        // 8. Update person's rescue status
        await client.query(
            `UPDATE people
             SET rescue_status = 'Hospitalized'
             WHERE person_id = $1`,
            [personId]
        );

        // 9. Commit all changes
        await client.query("COMMIT");
        transactionStarted = false;

        return res.status(201).json({
            message: "Person successfully admitted to the hospital.",
            admission: admissionResult.rows[0],
            hospital: {
                hospital_id: hospital.hospital_id,
                hospital_name: hospital.hospital_name
            },
            bed: {
                bed_id: bed.bed_id,
                bed_type: bed.bed_type,
                remaining_beds: bed.available_beds - 1
            },
            person: {
                person_id: person.person_id,
                name: person.name,
                rescue_status: "Hospitalized"
            }
        });

    } catch (error) {
        if (client && transactionStarted) {
            await client.query("ROLLBACK");
        }

        console.error("Hospital admission error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode
                ? error.message
                : "Internal server error while creating hospital admission."
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};

module.exports = {
    createHospitalAdmission
};
