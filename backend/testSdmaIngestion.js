
const { ingestSdmaAlerts } = require("./services/sdmaAlertService");

async function test() {
  try {
    const result = await ingestSdmaAlerts();
    console.log("SDMA INGESTION RESULT:");
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("SDMA TEST FAILED:", error);
  }

  process.exit(0);
}

test();
