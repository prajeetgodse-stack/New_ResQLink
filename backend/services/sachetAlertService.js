
const cheerio = require("cheerio");
const { XMLParser } = require("fast-xml-parser");
const pool = require("../config/database");

const FEED_URL =
    "https://sachet.ndma.gov.in/cap_public_website/rss/rss_maharashtra.xml";

const SOURCE_NAME = "NDMA SACHET Maharashtra";

const xmlParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    parseTagValue: false,
    trimValues: true
});

// SACHET severity to ResQLink severity
const SEVERITY_MAP = {
    Minor: "Low",
    Moderate: "Medium",
    Severe: "High",
    Extreme: "Critical"
};

// ------------------------------------------
// HELPER FUNCTIONS
// ------------------------------------------

function getValue(object, field) {
    if (!object || typeof object !== "object") {
        return null;
    }

    return object[`cap:${field}`] ?? object[field] ?? null;
}

function toArray(value) {
    if (value === null || value === undefined) {
        return [];
    }

    return Array.isArray(value) ? value : [value];
}

function cleanText(value) {
    if (value === null || value === undefined) {
        return "";
    }

    if (typeof value === "object") {
        return "";
    }

    return String(value).trim();
}

function parseDate(value) {
    const dateText = cleanText(value);

    if (!dateText) {
        return null;
    }

    const date = new Date(dateText);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    // Store a consistent UTC timestamp.
    return date.toISOString().slice(0, 19);
}

function normalizeLocation(value) {
    return cleanText(value)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

// ------------------------------------------
// FETCH LOCATION RECORDS FROM DATABASE
// ------------------------------------------

async function getLocations() {
    const result = await pool.query(
        `SELECT location_id, area_name, city, state
         FROM locations
         WHERE LOWER(state) = 'maharashtra'`
    );

    return result.rows;
}

// Match only exact known area/city names.
// Do not guess a location when the match is ambiguous.
function matchLocation(affectedArea, locations) {
    const areaText = cleanText(affectedArea);

    if (!areaText) {
        return null;
    }

    const parts = areaText
        .split(/[,;|/]+/)
        .map(normalizeLocation)
        .filter(Boolean);

    const areaNames = parts.length > 0
        ? parts
        : [normalizeLocation(areaText)];

    // Prefer an exact area_name match.
    for (const name of areaNames) {
        const matches = locations.filter(
            location =>
                normalizeLocation(location.area_name) === name
        );

        if (matches.length === 1) {
            return matches[0].location_id;
        }
    }

    // Otherwise, use an exact city match.
    for (const name of areaNames) {
        const matches = locations.filter(
            location =>
                normalizeLocation(location.city) === name
        );

        if (matches.length === 1) {
            return matches[0].location_id;
        }
    }

    // No reliable match: keep location_id NULL.
    return null;
}

// ------------------------------------------
// FETCH ALERT LISTING
// ------------------------------------------

async function fetchSachetListing() {
    const response = await fetch(FEED_URL);

    if (!response.ok) {
        throw new Error(
            `SACHET feed request failed: HTTP ${response.status}`
        );
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const alerts = [];
    const seenUrls = new Set();

    $('a[href*="FetchXMLFile"]').each((index, element) => {
        const title = $(element).text().trim();
        const link = $(element).attr("href");

        if (!title || !link) {
            return;
        }

        const capUrl = new URL(link, FEED_URL).href;

        if (seenUrls.has(capUrl)) {
            return;
        }

        seenUrls.add(capUrl);

        alerts.push({
            title,
            capUrl
        });
    });

    return alerts;
}

// ------------------------------------------
// DOWNLOAD AND PARSE CAP DOCUMENT
// ------------------------------------------

async function fetchCapDetails(alert) {
    const response = await fetch(alert.capUrl);

    if (!response.ok) {
        throw new Error(
            `CAP request failed: HTTP ${response.status}`
        );
    }

    const xmlData = await response.text();
    const parsed = xmlParser.parse(xmlData);

    const capAlert =
        parsed["cap:alert"] || parsed.alert;

    if (!capAlert) {
        throw new Error("CAP alert root element not found.");
    }

    const identifier = cleanText(
        getValue(capAlert, "identifier")
    );

    if (!identifier) {
        throw new Error("CAP identifier is missing.");
    }

    const infoBlocks = toArray(
        getValue(capAlert, "info")
    );

    if (infoBlocks.length === 0) {
        throw new Error("CAP info block not found.");
    }

    // Prefer English information when available.
    const info =
        infoBlocks.find(block =>
            cleanText(getValue(block, "language"))
                .toLowerCase()
                .startsWith("en")
        ) || infoBlocks[0];

    const areaBlocks = toArray(
        getValue(info, "area")
    );

    const affectedAreas = areaBlocks
        .map(area => cleanText(getValue(area, "areaDesc")))
        .filter(Boolean);

    const originalSeverity = cleanText(
        getValue(info, "severity")
    );

    const event = cleanText(
        getValue(info, "event")
    );

    const headline = cleanText(
        getValue(info, "headline")
    );

    const description = cleanText(
        getValue(info, "description")
    );

    const instruction = cleanText(
        getValue(info, "instruction")
    );

    const category = cleanText(
        getValue(info, "category")
    );

    const messageParts = [
        description,
        instruction,
        event ? `Event: ${event}` : "",
        affectedAreas.length
            ? `Affected area: ${affectedAreas.join(", ")}`
            : ""
    ].filter(Boolean);

    const title = headline || alert.title;

    const message =
        messageParts.join("\n\n") ||
        title;

    return {
        identifier,
        title,
        message,
        alertType: event || category || "Disaster Alert",
        severity: SEVERITY_MAP[originalSeverity] || null,
        originalSeverity: originalSeverity || null,
        sender: cleanText(getValue(capAlert, "sender")),
        publishedAt: parseDate(getValue(capAlert, "sent")),
        effective: parseDate(getValue(info, "effective")),
        expiresAt: parseDate(getValue(info, "expires")),
        affectedArea: affectedAreas.join(", "),
        sourceUrl: alert.capUrl
    };
}

// ------------------------------------------
// INSERT OR UPDATE ALERT IN DATABASE
// ------------------------------------------

async function saveAlert(details, locations) {
    const locationId = matchLocation(
        details.affectedArea,
        locations
    );

    const isExpired =
        details.expiresAt &&
        new Date(details.expiresAt + "Z") <= new Date();

    const result = await pool.query(
        `INSERT INTO alerts (
            emergency_id,
            title,
            message,
            alert_type,
            severity,
            expires_at,
            is_active,
            location_id,
            source_name,
            external_id,
            source_url,
            published_at,
            is_official
        )
        VALUES (
            NULL,
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            $8,
            $9,
            $10,
            $11,
            TRUE
        )
        ON CONFLICT (source_name, external_id)
        WHERE external_id IS NOT NULL
        DO UPDATE SET
            title = EXCLUDED.title,
            message = EXCLUDED.message,
            alert_type = EXCLUDED.alert_type,
            severity = EXCLUDED.severity,
            expires_at = EXCLUDED.expires_at,
            is_active = EXCLUDED.is_active,
            location_id = EXCLUDED.location_id,
            source_url = EXCLUDED.source_url,
            published_at = EXCLUDED.published_at,
            is_official = TRUE
        RETURNING alert_id`,
        [
            details.title,
            details.message,
            details.alertType,
            details.severity,
            details.expiresAt,
            !isExpired,
            locationId,
            SOURCE_NAME,
            details.identifier,
            details.sourceUrl,
            details.publishedAt
        ]
    );

    return {
        alertId: result.rows[0].alert_id,
        locationId
    };
}

// ------------------------------------------
// MAIN SACHET INGESTION FUNCTION
// ------------------------------------------

async function ingestSachetAlerts() {
    console.log("Starting Maharashtra SACHET ingestion...");

    const summary = {
        totalFound: 0,
        successful: 0,
        failed: 0,
        errors: [],
        alerts: []
    };

    try {
        const [feedAlerts, locations] = await Promise.all([
            fetchSachetListing(),
            getLocations()
        ]);

        summary.totalFound = feedAlerts.length;

        console.log(
            `Found ${feedAlerts.length} SACHET alert documents.`
        );

        for (const alert of feedAlerts) {
            try {
                const details = await fetchCapDetails(alert);

                const saved = await saveAlert(
                    details,
                    locations
                );

                summary.successful++;

                summary.alerts.push({
                    identifier: details.identifier,
                    title: details.title,
                    severity: details.severity,
                    originalSeverity: details.originalSeverity,
                    affectedArea: details.affectedArea,
                    locationId: saved.locationId,
                    alertId: saved.alertId
                });

                console.log(
                    `Saved alert: ${details.identifier}`
                );

            } catch (error) {
                summary.failed++;

                summary.errors.push({
                    feedTitle: alert.title,
                    error: error.message
                });

                console.error(
                    `Failed alert "${alert.title}":`,
                    error.message
                );
            }
        }

        console.log("\nSACHET INGESTION SUMMARY");
        console.log(summary);

        return summary;

    } catch (error) {
        console.error(
            "SACHET ingestion failed:",
            error.message
        );

        throw error;
    }
}

module.exports = {
    ingestSachetAlerts
};
