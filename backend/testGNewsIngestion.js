
require("dotenv").config();

const {
  ingestGNewsArticles,
} = require("./services/gnewsService");

async function testGNewsIngestion() {
  try {
    const result = await ingestGNewsArticles();

    console.log("\nGNEWS INGESTION RESULT:");
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("GNEWS INGESTION FAILED:", error.message);
  }

  process.exit(0);
}

testGNewsIngestion();
