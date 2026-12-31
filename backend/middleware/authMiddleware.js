
const jwt = require("jsonwebtoken");

// AUTHENTICATE USER USING JWT
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            message: "Access denied. Authentication token required."
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();

    } catch (error) {
        return res.status(403).json({
            message: "Invalid or expired token."
        });
    }
};

// AUTHORIZE USER BASED ON ROLE
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {

        const userRole = Number(req.user?.role_id);

        const isAuthorized = allowedRoles.some(
            role => Number(role) === userRole
        );

        if (!req.user || !isAuthorized) {
            return res.status(403).json({
                message: "Access denied. You do not have permission."
            });
        }

        next();
    };
};

// BACKWARD-COMPATIBLE EXPORTS
module.exports = authenticateToken;
module.exports.authenticateToken = authenticateToken;
module.exports.authorizeRoles = authorizeRoles;
