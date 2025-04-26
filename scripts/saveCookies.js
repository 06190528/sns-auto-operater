const puppeteer = require("puppeteer");
const { saveCookies, saveAccountData } = require("../firebase/firestoreClient");
require("dotenv").config();

async function loginAndSaveCookie(email, password) {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
  });

  try {
    const page = await browser.newPage();

    // Navigate to Twitter login page
    await page.goto("https://twitter.com/login");

    // Wait for and fill in username
    await page.waitForSelector('input[autocomplete="username"]');
    await page.type('input[autocomplete="username"]', email);

    // Click the Next button
    await page.click('div[role="button"]:has-text("Next")');

    // Wait for and fill in password
    await page.waitForSelector('input[type="password"]');
    await page.type('input[type="password"]', password);

    // Click the Login button
    await page.click('div[role="button"]:has-text("Log in")');

    // Wait for navigation to complete
    await page.waitForNavigation();

    // Get cookies
    const cookies = await page.cookies();

    // Generate account ID (use email as ID or hash it)
    const accountId = email.split("@")[0]; // Simple approach, could be more secure

    // Save account data
    await saveAccountData(accountId, {
      email,
      password, // Note: In production, consider encrypting this
    });

    // Save cookies
    await saveCookies(accountId, cookies);

    console.log(`Login successful and cookies saved for account: ${email}`);
    return { accountId, cookies };
  } catch (error) {
    console.error(`Error during login for ${email}:`, error);
    throw error;
  } finally {
    await browser.close();
  }
}
