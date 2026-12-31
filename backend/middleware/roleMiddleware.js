
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {

        console.log("\n========== ROLE AUTHORIZATION DEBUG ==========");

        // 1. Check authenticated user
        console.log("USER OBJECT:", req.user);

        if (!req.user) {
            console.log("RESULT: No authenticated user");

            return res.status(401).json({
                message: "Authentication required."
            });
        }

        // 2. Read actual role from JWT
        const userRole = Number(req.user.role_id);

        console.log("USER ID:", req.user.user_id);
        console.log("ACTUAL ROLE:", userRole);
        console.log("ALLOWED ROLES:", allowedRoles);

        // 3. Compare roles
        const isAuthorized = allowedRoles.some(
            role => Number(role) === userRole
        );

        console.log("IS AUTHORIZED:", isAuthorized);

        if (!isAuthorized) {
            console.log("RESULT: ACCESS DENIED");
            console.log("==============================================");

            return res.status(403).json({
                message: "Access denied. You do not have permission."
            });
        }

        console.log("RESULT: ACCESS GRANTED");
        console.log("==============================================");

        next();
    };
};

module.exports = authorizeRoles;
