const puppeteer = require("puppeteer");
const { getCookies, loadAccountData } = require("../firebase/firestoreClient");
require("dotenv").config();

async function loginUsingCookie(accountId) {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
  });

  try {
    const page = await browser.newPage();

    // Get account data
    const accountData = await loadAccountData(accountId);
    if (!accountData) {
      throw new Error(`Account ${accountId} not found in Firestore`);
    }

    // Get cookies from Firestore
    const cookies = await getCookies(accountId);

    if (!cookies) {
      throw new Error(`No cookies found for account ${accountId}`);
    }

    // Set cookies
    await page.setCookie(...cookies);

    // Navigate to Twitter
    await page.goto("https://twitter.com/home");

    // Wait for the home timeline to load
    await page
      .waitForSelector('article[data-testid="tweet"]', { timeout: 10000 })
      .catch(() =>
        console.log("Timeline might not be fully loaded, but continuing...")
      );

    console.log(
      `Successfully logged in with cookies for account: ${accountData.email}`
    );

    // Keep the browser open for a while to verify the login
    await new Promise((resolve) => setTimeout(resolve, 10000));

    return { page, browser };
  } catch (error) {
    console.error(
      `Error during login with cookies for account ${accountId}:`,
      error
    );
    await browser.close();
    throw error;
  }
}
