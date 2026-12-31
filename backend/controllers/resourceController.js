const pool = require("../config/database");

// ==========================================
// GET RESOURCE INVENTORY
// ==========================================

const getResourceInventory = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                ri.inventory_id,
                r.resource_id,
                r.resource_name,
                r.resource_type,
                l.location_id,
                l.city,
                l.area_name,
                ri.quantity,
                ri.last_updated
            FROM resource_inventory ri
            JOIN resources r
                ON ri.resource_id = r.resource_id
            JOIN locations l
                ON ri.location_id = l.location_id
            ORDER BY l.city, l.area_name, r.resource_name
        `);

        res.status(200).json({
            success: true,
            count: result.rows.length,
            inventory: result.rows
        });

    } catch (error) {
        console.error("Get Resource Inventory Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch resource inventory."
        });
    }
};

// ==========================================
// ALLOCATE RESOURCES TO A TEAM ASSIGNMENT
// ==========================================

const allocateResources = async (req, res) => {
    const { assignment_id, inventory_id, quantity_allocated } = req.body;

    const client = await pool.connect();

    try {
        if (
            !Number.isInteger(Number(assignment_id)) ||
            !Number.isInteger(Number(inventory_id)) ||
            !Number.isInteger(Number(quantity_allocated)) ||
            Number(assignment_id) <= 0 ||
            Number(inventory_id) <= 0 ||
            Number(quantity_allocated) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid assignment ID, inventory ID and quantity are required."
            });
        }

        await client.query("BEGIN");

        // Check team assignment
        const assignmentResult = await client.query(
            `SELECT assignment_id, status
             FROM team_assignments
             WHERE assignment_id = $1
             FOR UPDATE`,
            [Number(assignment_id)]
        );

        if (assignmentResult.rows.length === 0) {
            throw new Error("Team assignment not found.");
        }

        const assignmentStatus = assignmentResult.rows[0].status;

        if (
            !["assigned", "en_route", "on_scene", "rescuing"]
                .includes(String(assignmentStatus).toLowerCase())
        ) {
            throw new Error("Resources can only be allocated to an active team assignment.");
        }

        // Lock inventory row and check available stock
        const inventoryResult = await client.query(
            `SELECT inventory_id, quantity
             FROM resource_inventory
             WHERE inventory_id = $1
             FOR UPDATE`,
            [Number(inventory_id)]
        );

        if (inventoryResult.rows.length === 0) {
            throw new Error("Resource inventory record not found.");
        }

        const availableQuantity = inventoryResult.rows[0].quantity;

        if (availableQuantity < Number(quantity_allocated)) {
            throw new Error(
                `Insufficient stock. Available quantity: ${availableQuantity}.`
            );
        }

        // Deduct allocated quantity
        await client.query(
            `UPDATE resource_inventory
             SET quantity = quantity - $1,
                 last_updated = CURRENT_TIMESTAMP
             WHERE inventory_id = $2`,
            [Number(quantity_allocated), Number(inventory_id)]
        );

        // Record allocation
        const allocationResult = await client.query(
            `INSERT INTO resource_allocations
             (assignment_id, inventory_id, quantity_allocated)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [
                Number(assignment_id),
                Number(inventory_id),
                Number(quantity_allocated)
            ]
        );

        await client.query("COMMIT");

        res.status(201).json({
            success: true,
            message: "Resources allocated successfully.",
            allocation: allocationResult.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Allocate Resources Error:", error);

        const clientError = [
            "Team assignment not found.",
            "Resource inventory record not found."
        ].includes(error.message) ||
        error.message.startsWith("Insufficient stock.") ||
        error.message.startsWith("Resources can only be allocated");

        res.status(clientError ? 400 : 500).json({
            success: false,
            message: clientError ? error.message : "Failed to allocate resources."
        });

    } finally {
        client.release();
    }
};

// ==========================================
// RECORD RESOURCE USAGE
// ==========================================

const recordResourceUsage = async (req, res) => {
    const {
        allocation_id,
        quantity_used,
        usage_type,
        usage_notes
    } = req.body;

    const client = await pool.connect();

    try {
        if (
            !Number.isInteger(Number(allocation_id)) ||
            !Number.isInteger(Number(quantity_used)) ||
            Number(allocation_id) <= 0 ||
            Number(quantity_used) <= 0 ||
            !["Distributed", "Consumed", "Used_In_Rescue"]
                .includes(usage_type)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid allocation ID, quantity and usage type are required."
            });
        }

        await client.query("BEGIN");

        // Lock allocation record
        const allocationResult = await client.query(
            `SELECT allocation_id, quantity_allocated
             FROM resource_allocations
             WHERE allocation_id = $1
             FOR UPDATE`,
            [Number(allocation_id)]
        );

        if (allocationResult.rows.length === 0) {
            throw new Error("Resource allocation not found.");
        }

        const allocated = allocationResult.rows[0].quantity_allocated;

        // Calculate previously used quantity
        const usageResult = await client.query(
            `SELECT COALESCE(SUM(quantity_used), 0) AS total_used
             FROM resource_usage
             WHERE allocation_id = $1`,
            [Number(allocation_id)]
        );

        // Calculate previously returned quantity
        const returnResult = await client.query(
            `SELECT COALESCE(SUM(quantity_returned), 0) AS total_returned
             FROM resource_returns
             WHERE allocation_id = $1`,
            [Number(allocation_id)]
        );

        const totalUsed = Number(usageResult.rows[0].total_used);
        const totalReturned = Number(returnResult.rows[0].total_returned);

        const remaining =
            Number(allocated) - totalUsed - totalReturned;

        if (Number(quantity_used) > remaining) {
            throw new Error(
                `Usage exceeds remaining allocated quantity. Remaining: ${remaining}.`
            );
        }

        // Record usage
        const result = await client.query(
            `INSERT INTO resource_usage
             (allocation_id, quantity_used, usage_type, usage_notes)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [
                Number(allocation_id),
                Number(quantity_used),
                usage_type,
                usage_notes || null
            ]
        );

        await client.query("COMMIT");

        res.status(201).json({
            success: true,
            message: "Resource usage recorded successfully.",
            usage: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Record Resource Usage Error:", error);

        const clientError =
            error.message === "Resource allocation not found." ||
            error.message.startsWith("Usage exceeds remaining");

        res.status(clientError ? 400 : 500).json({
            success: false,
            message: clientError
                ? error.message
                : "Failed to record resource usage."
        });

    } finally {
        client.release();
    }
};

// ==========================================
// RECORD RESOURCE RETURNS
// ==========================================

const recordResourceReturn = async (req, res) => {
    const {
        allocation_id,
        quantity_returned,
        return_condition,
        return_notes
    } = req.body;

    const client = await pool.connect();

    try {
        if (
            !Number.isInteger(Number(allocation_id)) ||
            !Number.isInteger(Number(quantity_returned)) ||
            Number(allocation_id) <= 0 ||
            Number(quantity_returned) <= 0 ||
            !["Usable", "Damaged", "Expired"].includes(return_condition)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid allocation ID, quantity and return condition are required."
            });
        }

        await client.query("BEGIN");

        // Lock allocation record
        const allocationResult = await client.query(
            `SELECT allocation_id, inventory_id, quantity_allocated
             FROM resource_allocations
             WHERE allocation_id = $1
             FOR UPDATE`,
            [Number(allocation_id)]
        );

        if (allocationResult.rows.length === 0) {
            throw new Error("Resource allocation not found.");
        }

        const allocation = allocationResult.rows[0];

        // Calculate previously used quantity
        const usageResult = await client.query(
            `SELECT COALESCE(SUM(quantity_used), 0) AS total_used
             FROM resource_usage
             WHERE allocation_id = $1`,
            [Number(allocation_id)]
        );

        // Calculate previously returned quantity
        const returnResult = await client.query(
            `SELECT COALESCE(SUM(quantity_returned), 0) AS total_returned
             FROM resource_returns
             WHERE allocation_id = $1`,
            [Number(allocation_id)]
        );

        const totalUsed = Number(usageResult.rows[0].total_used);
        const totalReturned = Number(returnResult.rows[0].total_returned);

        const remaining =
            Number(allocation.quantity_allocated) -
            totalUsed -
            totalReturned;

        if (Number(quantity_returned) > remaining) {
            throw new Error(
                `Return exceeds remaining allocated quantity. Remaining: ${remaining}.`
            );
        }

        // Record the return
        const result = await client.query(
            `INSERT INTO resource_returns
             (allocation_id, quantity_returned, return_condition, return_notes)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [
                Number(allocation_id),
                Number(quantity_returned),
                return_condition,
                return_notes || null
            ]
        );

        // Restore stock only if the returned resources are usable
        if (return_condition === "Usable") {
            await client.query(
                `UPDATE resource_inventory
                 SET quantity = quantity + $1,
                     last_updated = CURRENT_TIMESTAMP
                 WHERE inventory_id = $2`,
                [
                    Number(quantity_returned),
                    allocation.inventory_id
                ]
            );
        }

        await client.query("COMMIT");

        res.status(201).json({
            success: true,
            message: return_condition === "Usable"
                ? "Usable resources returned and inventory restored."
                : "Return recorded. Stock was not restored because resources are damaged or expired.",
            return: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Record Resource Return Error:", error);

        const clientError =
            error.message === "Resource allocation not found." ||
            error.message.startsWith("Return exceeds remaining");

        res.status(clientError ? 400 : 500).json({
            success: false,
            message: clientError
                ? error.message
                : "Failed to record resource return."
        });

    } finally {
        client.release();
    }
};

// ==========================================
// GET RESOURCE ALLOCATION HISTORY
// ==========================================

const getResourceAllocations = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                ra.allocation_id,
                ra.assignment_id,
                rt.team_id,
                rt.team_name,
                e.emergency_id,
                r.resource_name,
                r.resource_type,
                l.city,
                l.area_name,
                ra.quantity_allocated,

                COALESCE(u.total_used, 0) AS total_used,
                COALESCE(ret.total_returned, 0) AS total_returned,

                ra.quantity_allocated
                - COALESCE(u.total_used, 0)
                - COALESCE(ret.total_returned, 0)
                AS remaining_quantity

            FROM resource_allocations ra

            JOIN team_assignments ta
                ON ra.assignment_id = ta.assignment_id

            JOIN rescue_teams rt
                ON ta.team_id = rt.team_id

            JOIN emergencies e
                ON ta.emergency_id = e.emergency_id

            JOIN resource_inventory ri
                ON ra.inventory_id = ri.inventory_id

            JOIN resources r
                ON ri.resource_id = r.resource_id

            JOIN locations l
                ON ri.location_id = l.location_id

            LEFT JOIN (
                SELECT allocation_id,
                       SUM(quantity_used) AS total_used
                FROM resource_usage
                GROUP BY allocation_id
            ) u ON ra.allocation_id = u.allocation_id

            LEFT JOIN (
                SELECT allocation_id,
                       SUM(quantity_returned) AS total_returned
                FROM resource_returns
                GROUP BY allocation_id
            ) ret ON ra.allocation_id = ret.allocation_id

            ORDER BY ra.allocated_at DESC
        `);

        res.status(200).json({
            success: true,
            count: result.rows.length,
            allocations: result.rows
        });

    } catch (error) {
        console.error("Get Resource Allocations Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch resource allocation history."
        });
    }
};
// ==========================================
// EXPORT RESOURCE CONTROLLER FUNCTIONS
// ==========================================

module.exports = {
    getResourceInventory,
    allocateResources,
    recordResourceUsage,
    recordResourceReturn,
    getResourceAllocations
};
    