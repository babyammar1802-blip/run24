
const cheerio = require("cheerio");

const LOGIN_URL = "https://sportx-dev.vercel.app/api/landing";

const TEST_DURATION = 3 * 60 * 1000; // 3 minutes
const INTERVAL = 5 * 60 * 1000;     // 5 minutes

const CONCURRENCY = 1000;
const REQUEST_DELAY = 0; // milliseconds between batches

async function loginAttempt(index) {
  try {
    const pageResponse = await fetch(LOGIN_URL);
    const html = await pageResponse.text();

    const $ = cheerio.load(html);
    const csrfToken = $('input[name="_token"]').val();

    if (!csrfToken) {
      throw new Error("CSRF token not found");
    }

    const cookies = pageResponse.headers.getSetCookie?.() || [];

    const cookieHeader = cookies
      .map(cookie => cookie.split(";")[0])
      .join("; ");

    const form = new URLSearchParams({
      _token: csrfToken,
      identity: "YOUR_TEST_EMAIL",
      password: "YOUR_TEST_PASSWORD",
    });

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
  const startTime = Date.now();
  const endTime = startTime + TEST_DURATION;

  let total = 0;
  let successful = 0;
  let failed = 0;

  console.log("\n===== Load Test Started =====");

  while (Date.now() < endTime) {
    const remaining = endTime - Date.now();

    if (remaining <= 0) break;

    const batchSize = Math.min(
      CONCURRENCY,
      Math.ceil(remaining / 1000) * CONCURRENCY
    );

    const batch = [];

    for (let i = 0; i < batchSize; i++) {
      batch.push(loginAttempt(total + i + 1));
    }

    const results = await Promise.all(batch);

    total += results.length;
    successful += results.filter(r => r.success).length;
    failed += results.filter(r => !r.success).length;

    console.log({
      total,
      successful,
      failed,
      elapsed: Math.round((Date.now() - startTime) / 1000) + "s"
    });

    await new Promise(resolve =>
      setTimeout(resolve, REQUEST_DELAY)
    );
  }

  console.log("\n===== Load Test Completed =====");
  console.log({ total, successful, failed });
}

async function scheduler() {
  while (true) {
    const start = Date.now();

    try {
      await runLoadTest();
    } catch (error) {
      console.error("Load test failed:", error);
    }

    const elapsed = Date.now() - start;
    const idleTime = Math.max(0, INTERVAL - elapsed);

    console.log(
      `Next test starts in ${Math.round(idleTime / 1000)} seconds`
    );

    await new Promise(resolve =>
      setTimeout(resolve, idleTime)
    );
  }
}

scheduler().catch(console.error);
