
const pool = require("../config/database");

const GNEWS_API_URL = "https://gnews.io/api/v4/search";
const SOURCE_NAME = "GNews Maharashtra";

const DISASTER_KEYWORDS = [
  "flood",
  "flooding",
  "flash flood",
  "fire",
  "fire breaks out",
  "factory fire",
  "building fire",
  "landslide",
  "cyclone",
  "earthquake",
  "gas leak",
  "chemical leak",
  "cloudburst",
  "heavy rainfall",
  "heavy rain",
  "storm",
  "heatwave",
  "heat wave",
  "disaster",
  "rescue operation",
  "evacuation",
];

const MAHARASHTRA_LOCATIONS = [
  "maharashtra",
  "mumbai",
  "thane",
  "navi mumbai",
  "pune",
  "nagpur",
  "nashik",
  "kolhapur",
  "satara",
  "sangli",
  "solapur",
  "ratnagiri",
  "sindhudurg",
  "raigad",
  "palghar",
  "chhatrapati sambhajinagar",
  "aurangabad",
  "jalgaon",
  "amravati",
  "akola",
  "latur",
  "beed",
  "dhule",
  "nandurbar",
  "wardha",
  "bhandara",
  "gondia",
  "chandrapur",
  "yavatmal",
  "parbhani",
  "hingoli",
  "dharashiv",
  "osmanabad",
  "washim",
];

function cleanText(value = "") {
  return String(value).replace(/\s+/g, " ").trim();
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function containsKeyword(text, keywords) {
  return keywords.some((keyword) => text.includes(keyword));
}

function classifyDisaster(text) {
  const value = text.toLowerCase();

  if (value.includes("flood")) return "Flood";
  if (value.includes("landslide")) return "Landslide";
  if (value.includes("cyclone")) return "Cyclone";
  if (value.includes("earthquake")) return "Earthquake";

  if (
    value.includes("gas leak") ||
    value.includes("chemical leak")
  ) {
    return "Gas Leak";
  }

  if (value.includes("fire")) return "Fire";

  if (
    value.includes("heatwave") ||
    value.includes("heat wave")
  ) {
    return "Heat Wave";
  }

  if (
    value.includes("heavy rain") ||
    value.includes("heavy rainfall") ||
    value.includes("cloudburst") ||
    value.includes("storm")
  ) {
    return "Heavy Rainfall";
  }

  return "Disaster News";
}

// Filter using the title and description, not the full article content.
function isRelevantArticle(article) {
  const text = cleanText(
    `${article.title || ""} ${article.description || ""}`
  ).toLowerCase();

  const hasDisasterKeyword = containsKeyword(
    text,
    DISASTER_KEYWORDS
  );

  const hasMaharashtraLocation = containsKeyword(
    text,
    MAHARASHTRA_LOCATIONS
  );

  return hasDisasterKeyword && hasMaharashtraLocation;
}

async function fetchWithRetry(url, options, maxRetries = 3) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, options);

    if (response.ok) {
      return response;
    }

    if (response.status === 429 && attempt < maxRetries) {
      const waitTime = 2000 * (attempt + 1);
      await delay(waitTime);
      continue;
    }

    const errorData = await response.json().catch(() => ({}));

    throw new Error(
      `GNews API error ${response.status}: ${
        errorData.errors?.join(", ") ||
        JSON.stringify(errorData)
      }`
    );
  }

  throw new Error("GNews request failed after retries");
}

async function fetchGNewsArticles() {
  const apiKey = process.env.GNEWS_API_KEY;

  if (!apiKey) {
    throw new Error("GNEWS_API_KEY is missing from .env");
  }

  const searchQueries = [
    "Maharashtra flood OR fire OR landslide",
    "Maharashtra cyclone OR earthquake OR gas leak",
    "Mumbai OR Pune OR Thane disaster fire flood",
  ];

  const allArticles = [];

  for (let i = 0; i < searchQueries.length; i++) {
    if (i > 0) {
      await delay(2000);
    }

    const params = new URLSearchParams({
      q: searchQueries[i],
      lang: "en",
      country: "in",
      max: "10",
      sortby: "publishedAt",
    });

    const response = await fetchWithRetry(
      `${GNEWS_API_URL}?${params.toString()}`,
      {
        headers: {
          "X-Api-Key": apiKey,
        },
      }
    );

    const data = await response.json();

    if (Array.isArray(data.articles)) {
      allArticles.push(...data.articles);
    }
  }

  // Remove duplicate articles based on URL.
  const uniqueArticles = [
    ...new Map(
      allArticles
        .filter((article) => article.url)
        .map((article) => [article.url, article])
    ).values(),
  ];

  return uniqueArticles.filter(isRelevantArticle);
}

async function saveGNewsArticle(article) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const title = cleanText(article.title).slice(0, 200);

    const description = cleanText(
      article.description || article.content || title
    );

    const disasterType = classifyDisaster(
      `${title} ${description}`
    );

    const publishedAt = article.publishedAt
      ? new Date(article.publishedAt)
      : null;

    if (publishedAt && Number.isNaN(publishedAt.getTime())) {
      throw new Error("Invalid publication date");
    }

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
        published_at,
        is_official,
        is_active
      )
      VALUES ($1, $2, $3, NULL, $4, $5, $6, $7, FALSE, TRUE)

      ON CONFLICT (source_name, external_id)
      WHERE external_id IS NOT NULL

      DO UPDATE SET
        title = EXCLUDED.title,
        message = EXCLUDED.message,
        alert_type = EXCLUDED.alert_type,
        source_url = EXCLUDED.source_url,
        published_at = EXCLUDED.published_at,
        is_official = FALSE,
        is_active = TRUE

      RETURNING alert_id
      `,
      [
        title,
        description,
        disasterType,
        SOURCE_NAME,
        article.url,
        article.url,
        publishedAt,
      ]
    );

    await client.query("COMMIT");

    return {
      alertId: result.rows[0].alert_id,
      title,
      source: article.source?.name || "Unknown",
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function ingestGNewsArticles() {
  const summary = {
    source: SOURCE_NAME,
    totalFound: 0,
    successful: 0,
    failed: 0,
    articles: [],
    errors: [],
  };

  try {
    const articles = await fetchGNewsArticles();

    summary.totalFound = articles.length;

    for (const article of articles) {
      try {
        const saved = await saveGNewsArticle(article);

        summary.successful++;
        summary.articles.push(saved);
      } catch (error) {
        summary.failed++;

        summary.errors.push({
          title: article.title,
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
  ingestGNewsArticles,
};
