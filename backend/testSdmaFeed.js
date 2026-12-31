
const cheerio = require("cheerio");

const HOME_URL = "https://sdma.maharashtra.gov.in/en/";

const PRESS_URL =
    "https://sdma.maharashtra.gov.in/en/category/press-release/";

async function fetchPage(url) {
    const response = await fetch(url, {
        headers: {
            "User-Agent": "Mozilla/5.0 ResQLink/1.0"
        }
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${url}`);
    }

    return cheerio.load(await response.text());
}

async function inspectHomepage() {
    console.log("\n========== HOMEPAGE UPDATES ==========");

    const $ = await fetchPage(HOME_URL);

    const updates = [];

    $(".news-ticker-horizontal ul.slides li a").each(
        (index, element) => {
            const title = $(element)
                .text()
                .replace(/\s+/g, " ")
                .trim();

            const link = $(element).attr("href");

            if (!title || !link) return;

            updates.push({
                title,
                url: new URL(link, HOME_URL).href
            });
        }
    );

    console.log("Total updates:", updates.length);

    for (const update of updates) {
        console.log("\nUPDATE:", update);

        if (!update.url.includes("sdma.maharashtra.gov.in")) {
            continue;
        }

        try {
            const article = await fetchPage(update.url);

            console.log("ARTICLE TITLE:",
                article("h1").first().text().trim()
            );

            console.log("DATE ELEMENTS:");

            article("time, .date, .posted-on, .entry-date")
                .each((i, element) => {
                    console.log(
                        article(element).text().trim(),
                        article(element).attr("datetime") || ""
                    );
                });

        } catch (error) {
            console.log("Article inspection:", error.message);
        }
    }
}

async function inspectPressReleases() {
    console.log("\n========== PRESS RELEASES ==========");

    const $ = await fetchPage(PRESS_URL);

    $(".awardContent").each((index, element) => {
        const card = $(element);
        const title = card.find("h2").first().text().trim();
        const description = card.find("p").first().text().trim();

        const links = [];

        card.find("a[href]").each((i, anchor) => {
            links.push({
                text: $(anchor).text().trim(),
                url: $(anchor).attr("href")
            });
        });

        const parent = card.parent();

        console.log({
            title,
            description,
            links,
            parentText: parent.text()
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 1000)
        });
    });
}

async function main() {
    await inspectHomepage();
    await inspectPressReleases();
}

main().catch(error => {
    console.error("Diagnostic failed:", error.message);
});
