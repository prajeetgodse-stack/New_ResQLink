const pool = require("../config/database");


// =====================================================
// 1. GET ALL HOSPITALS
// =====================================================

const getHospitals = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                h.hospital_id,
                h.hospital_name,
                h.contact_number,
                h.location_id,
                l.area_name,
                l.city,
                l.state,
                l.latitude,
                l.longitude,
                h.emergency_capacity,
                h.status
            FROM hospitals h
            JOIN locations l
                ON h.location_id = l.location_id
            ORDER BY h.hospital_id;
        `);

        res.status(200).json(result.rows);

    } catch (error) {
        console.error("Error fetching hospitals:", error);

        res.status(500).json({
            message: "Failed to fetch hospitals."
        });
    }
};


// =====================================================
// 2. GET HOSPITAL BY ID
// =====================================================

const getHospitalById = async (req, res) => {
    try {
        const hospitalId = req.params.id;

        const result = await pool.query(
            `SELECT
                h.hospital_id,
                h.hospital_name,
                h.contact_number,
                h.location_id,
                l.area_name,
                l.city,
                l.state,
                l.latitude,
                l.longitude,
                h.emergency_capacity,
                h.status
             FROM hospitals h
             JOIN locations l
                ON h.location_id = l.location_id
             WHERE h.hospital_id = $1::INTEGER`,
            [hospitalId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Hospital not found."
            });
        }

        res.status(200).json(result.rows[0]);

    } catch (error) {
        console.error("Error fetching hospital:", error);

        res.status(500).json({
            message: "Failed to fetch hospital."
        });
    }
};


// =====================================================
// 3. GET BEDS FOR A HOSPITAL
// =====================================================

const getHospitalBeds = async (req, res) => {
    try {
        const hospitalId = req.params.id;

        // Check hospital exists
        const hospitalResult = await pool.query(
            `SELECT
                hospital_id,
                hospital_name,
                status
             FROM hospitals
             WHERE hospital_id = $1::INTEGER`,
            [hospitalId]
        );

        if (hospitalResult.rows.length === 0) {
            return res.status(404).json({
                message: "Hospital not found."
            });
        }

        // Get bed information
        const bedResult = await pool.query(
            `SELECT
                bed_id,
                hospital_id,
                bed_type,
                total_beds,
                available_beds,
                last_updated
             FROM hospital_beds
             WHERE hospital_id = $1::INTEGER
             ORDER BY
                CASE bed_type
                    WHEN 'Emergency' THEN 1
                    WHEN 'ICU' THEN 2
                    WHEN 'General' THEN 3
                    WHEN 'Isolation' THEN 4
                    ELSE 5
                END`,
            [hospitalId]
        );

        res.status(200).json({
            hospital: hospitalResult.rows[0],
            beds: bedResult.rows
        });

    } catch (error) {
        console.error("Error fetching hospital beds:", error);

        res.status(500).json({
            message: "Failed to fetch hospital beds."
        });
    }
};


// =====================================================
// EXPORT FUNCTIONS
// =====================================================

module.exports = {
    getHospitals,
    getHospitalById,
    getHospitalBeds
};
