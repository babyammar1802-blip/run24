const cheerio = require("cheerio");

// const LOGIN_URL = "https://safaalsalam.com/login";

const LOGIN_URL="https://sportx-dev.vercel.app/api/landing"

const TOTAL_REQUESTS = 100000000;
const CONCURRENCY = 1000;

async function loginAttempt(index) {
  try {
    // Get fresh CSRF token + session cookie
    const pageResponse = await fetch(LOGIN_URL);
    const html = await pageResponse.text();

    const $ = cheerio.load(html);
    const csrfToken = $('input[name="_token"]').val();

    if (!csrfToken) {
      throw new Error("CSRF token not found");
    }

    const cookies = pageResponse.headers.getSetCookie?.() || [];

    const cookieHeader = cookies
      .map((cookie) => cookie.split(";")[0])
      .join("; ");

    const form = new URLSearchParams({
      _token: csrfToken,
      identity: "zeesa18.3@gmail.com",
      password: "sajsajsjajsaj",
    });

    console.log(`[${index}] Sending login request`);

    const response = await fetch(LOGIN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "text/html,application/xhtml+xml",
        Cookie: cookieHeader,
      },
      body: form,
      redirect: "manual",
    });

    console.log(`[${index}] Status: ${response.status}`);

    return {
      index,
      status: response.status,
      success: response.ok,
    };
  } catch (error) {
    console.error(`[${index}] Error:`, error.message);

    return {
      index,
      success: false,
      error: error.message,
    };
  }
}

async function runLoadTest() {
  const results = [];

  for (let i = 0; i < TOTAL_REQUESTS; i += CONCURRENCY) {
    const batch = [];

    for (
      let j = i;
      j < Math.min(i + CONCURRENCY, TOTAL_REQUESTS);
      j++
    ) {
      batch.push(loginAttempt(j + 1));
    }

    const batchResults = await Promise.all(batch);
    results.push(...batchResults);

    console.log(
      `Completed ${Math.min(i + CONCURRENCY, TOTAL_REQUESTS)}/${TOTAL_REQUESTS}`
    );
  }

  const successful = results.filter((r) => r.success).length;
  const failed = results.length - successful;

  console.log("\n===== Test Complete =====");
  console.log("Total:", results.length);
  console.log("Successful:", successful);
  console.log("Failed:", failed);
}

runLoadTest().catch(console.error);