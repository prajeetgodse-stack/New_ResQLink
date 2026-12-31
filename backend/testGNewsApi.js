
require("dotenv").config();

async function testGNews() {
  try {
    const apiKey = process.env.GNEWS_API_KEY;

    if (!apiKey) {
      throw new Error("GNEWS_API_KEY was not found in .env");
    }

    const params = new URLSearchParams({
      q: 'Maharashtra AND (flood OR fire OR landslide OR cyclone OR earthquake)',
      lang: "en",
      country: "in",
      max: "5",
      sortby: "publishedAt",
    });

    const response = await fetch(
      `https://gnews.io/api/v4/search?${params}`,
      {
        headers: {
          "X-Api-Key": apiKey,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        `GNews API error ${response.status}: ${JSON.stringify(data)}`
      );
    }

    console.log("GNEWS API CONNECTION SUCCESSFUL");
    console.log("Total matching articles:", data.totalArticles);

    console.log("\nARTICLES:");

    data.articles.forEach((article, index) => {
      console.log(`\n${index + 1}. ${article.title}`);
      console.log("Source:", article.source.name);
      console.log("Published:", article.publishedAt);
      console.log("URL:", article.url);
    });
  } catch (error) {
    console.error("GNEWS TEST FAILED:", error.message);
  }
}

testGNews();
