
const cheerio = require("cheerio");
const { XMLParser } = require("fast-xml-parser");

const FEED_URL =
    "https://sachet.ndma.gov.in/cap_public_website/rss/rss_maharashtra.xml";

const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    parseTagValue: false,
    trimValues: true
});

function getValue(object, field) {
    if (!object || typeof object !== "object") return null;

    return object[`cap:${field}`] ?? object[field] ?? null;
}

function toArray(value) {
    if (value === null || value === undefined) return [];
    return Array.isArray(value) ? value : [value];
}

async function testSachetFeed() {
    try {
        console.log("STEP 1: Fetching Maharashtra alert listing...");

        const response = await fetch(FEED_URL);

        if (!response.ok) {
            throw new Error(`Feed HTTP Error: ${response.status}`);
        }

        const html = await response.text();
        const $ = cheerio.load(html);
        const alerts = [];

        $('a[href*="FetchXMLFile"]').each((index, element) => {
            const title = $(element).text().trim();
            const link = $(element).attr("href");

            if (title && link) {
                alerts.push({
                    title,
                    capUrl: new URL(link, FEED_URL).href
                });
            }
        });

        console.log("Total alerts found:", alerts.length);

        if (alerts.length === 0) {
            console.log("No alerts found.");
            return;
        }

        console.log("\nSTEP 2: Testing first 5 CAP documents...\n");

        const results = [];
        const seenIdentifiers = new Set();

        for (const [index, alert] of alerts.slice(0, 5).entries()) {
            console.log(`\n========== ALERT ${index + 1} ==========`);

            try {
                const capResponse = await fetch(alert.capUrl);

                if (!capResponse.ok) {
                    throw new Error(`CAP HTTP Error: ${capResponse.status}`);
                }

                const xmlData = await capResponse.text();
                const parsed = parser.parse(xmlData);

                const capAlert =
                    parsed["cap:alert"] || parsed.alert;

                if (!capAlert) {
                    throw new Error("CAP alert root element not found.");
                }

                const infoBlocks = toArray(getValue(capAlert, "info"));

                if (infoBlocks.length === 0) {
                    throw new Error("CAP info block not found.");
                }

                const info = infoBlocks[0];
                const areaBlocks = toArray(getValue(info, "area"));
                const area = areaBlocks[0] || {};

                const identifier = getValue(capAlert, "identifier");

                const details = {
                    identifier,
                    sender: getValue(capAlert, "sender"),
                    sent: getValue(capAlert, "sent"),
                    messageType: getValue(capAlert, "msgType"),
                    event: getValue(info, "event"),
                    headline: getValue(info, "headline"),
                    description: getValue(info, "description"),
                    urgency: getValue(info, "urgency"),
                    severity: getValue(info, "severity"),
                    certainty: getValue(info, "certainty"),
                    effective: getValue(info, "effective"),
                    expires: getValue(info, "expires"),
                    affectedArea: getValue(area, "areaDesc")
                };

                if (identifier) {
                    if (seenIdentifiers.has(identifier)) {
                        console.log("Duplicate identifier found:", identifier);
                    } else {
                        seenIdentifiers.add(identifier);
                    }
                }

                console.log("Feed title:", alert.title);

                Object.entries(details).forEach(([key, value]) => {
                    console.log(`${key}:`, value ?? "Not provided");
                });

                results.push({
                    success: true,
                    identifier: identifier || null,
                    severity: details.severity || null,
                    affectedArea: details.affectedArea || null
                });

            } catch (error) {
                console.error("ALERT TEST FAILED:", error.message);

                results.push({
                    success: false,
                    error: error.message
                });
            }
        }

        console.log("\n========== FINAL TEST SUMMARY ==========");

        console.log("Documents tested:", results.length);
        console.log("Successful:", results.filter(r => r.success).length);
        console.log("Failed:", results.filter(r => !r.success).length);
        console.log("Unique identifiers:", seenIdentifiers.size);

        console.log("\n========================================");

    } catch (error) {
        console.error("\nFeed test failed:", error.message);
    }
}

testSachetFeed();
