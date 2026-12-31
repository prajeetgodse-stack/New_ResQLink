
const cheerio = require("cheerio");
const pool = require("../config/database");

const HOME_URL = "https://sdma.maharashtra.gov.in/en/";
const PRESS_RELEASE_URL =
  "https://sdma.maharashtra.gov.in/en/category/press-release/";

const SOURCE_NAME = "Maharashtra SDMA";

const cleanText = (value = "") =>
  value.replace(/\s+/g, " ").trim();

// Generate a consistent ID from an update title.
// This helps identify the same article even when it has different URLs.
function createExternalId(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function classifyUpdate(title) {
  const value = title.toLowerCase();

  if (
    value.includes("warning") ||
    value.includes("alert") ||
    value.includes("advisory")
  ) {
    return "SDMA Advisory";
  }

  if (value.includes("plan") || value.includes("preparedness")) {
    return "Preparedness Update";
  }

  return "SDMA Update";
}

function getArticleUrl($, element, fallbackUrl, title) {
  const links = $(element).find("a[href]").toArray();

  // First, look for a direct SDMA article link.
  for (const link of links) {
    const href = $(link).attr("href");

    if (!href) continue;

    try {
      const url = new URL(href, HOME_URL);

      if (
        url.hostname === "sdma.maharashtra.gov.in" &&
        !url.pathname.includes("/category/") &&
        !url.pathname.includes("/tag/")
      ) {
        return url.href;
      }
    } catch (_) {
      // Ignore invalid links.
    }
  }

  // If the article URL is available inside a social sharing link,
  // extract the original URL.
  for (const link of links) {
    const href = $(link).attr("href");

    if (!href) continue;

    try {
      const url = new URL(href, HOME_URL);
      const sharedUrl = url.searchParams.get("u");

      if (sharedUrl) {
        return new URL(sharedUrl).href;
      }
    } catch (_) {
      // Ignore invalid links.
    }
  }

  // Fallback when an article URL cannot be extracted.
  return `${fallbackUrl}#${encodeURIComponent(createExternalId(title))}`;
}

async function fetchPage(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "ResQLink Disaster Alert Aggregator",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  }

  const html = await response.text();
  return cheerio.load(html);
}

// Fetch Latest Updates from the SDMA homepage.
async function getLatestUpdates() {
  const $ = await fetchPage(HOME_URL);
  const updates = [];

  $(".news-ticker-horizontal ul.slides li a").each((_, element) => {
    const title = cleanText(
      $(element).clone().children().remove().end().text()
    );

    const href = $(element).attr("href");

    if (!title || !href) return;

    updates.push({
      title: title.slice(0, 200),
      message: title,
      sourceUrl: new URL(href, HOME_URL).href,
    });
  });

  return updates;
}

// Fetch official SDMA press releases.
async function getPressReleases() {
  const $ = await fetchPage(PRESS_RELEASE_URL);
  const updates = [];

  $(".awardContent").each((_, element) => {
    const title = cleanText($(element).find("h2").first().text());
    const description = cleanText(
      $(element).find("p").first().text()
    );

    if (!title) return;

    const sourceUrl = getArticleUrl(
      $,
      element,
      PRESS_RELEASE_URL,
      title
    );

    updates.push({
      title: title.slice(0, 200),
      message: description || title,
      sourceUrl,
    });
  });

  return updates;
}

// Save or update an SDMA record.
async function saveUpdate(update) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const alertType = classifyUpdate(update.title);
    const externalId = createExternalId(update.title);

    const result = await client.query(
      `
      INSERT INTO alerts (
        title,
        message,
        alert_type,
        severity,
        source_name,
        external_id,
        source_url,
        is_official,
        is_active
      )
      VALUES ($1, $2, $3, NULL, $4, $5, $6, TRUE, TRUE)

      ON CONFLICT (source_name, external_id)
      WHERE external_id IS NOT NULL

      DO UPDATE SET
        title = EXCLUDED.title,
        message = EXCLUDED.message,
        alert_type = EXCLUDED.alert_type,
        source_url = EXCLUDED.source_url,
        is_official = TRUE,
        is_active = TRUE

      RETURNING alert_id
      `,
      [
        update.title,
        update.message,
        alertType,
        SOURCE_NAME,
        externalId,
        update.sourceUrl,
      ]
    );

    await client.query("COMMIT");

    return {
      alertId: result.rows[0].alert_id,
      title: update.title,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Main SDMA ingestion function.
async function ingestSdmaAlerts() {
  const summary = {
    source: SOURCE_NAME,
    totalFound: 0,
    successful: 0,
    failed: 0,
    alerts: [],
    errors: [],
  };

  try {
    const [latestUpdates, pressReleases] = await Promise.all([
      getLatestUpdates(),
      getPressReleases(),
    ]);

    // Remove duplicates based on normalized title.
    const uniqueUpdates = [
      ...new Map(
        [...latestUpdates, ...pressReleases].map((item) => [
          createExternalId(item.title),
          item,
        ])
      ).values(),
    ];

    summary.totalFound = uniqueUpdates.length;

    for (const update of uniqueUpdates) {
      try {
        const saved = await saveUpdate(update);

        summary.successful++;
        summary.alerts.push(saved);
      } catch (error) {
        summary.failed++;

        summary.errors.push({
          title: update.title,
          error: error.message,
        });
      }
    }
  } catch (error) {
    summary.errors.push({
      error: error.message,
    });
  }

  return summary;
}

module.exports = {
  ingestSdmaAlerts,
};
