import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import AnonymizeUAPlugin from "puppeteer-extra-plugin-anonymize-ua";
import { saveCookies, saveAccountData } from "../firebase/firestoreClient";
import { TwitterAccount, OperationResult } from "../types";
import * as dotenv from "dotenv";

// 環境変数のロード
dotenv.config();

// ステルスプラグインを追加
puppeteer.use(StealthPlugin());

// ユーザーエージェントを設定（一般的なWindows Chromeに）
puppeteer.use(AnonymizeUAPlugin({ makeWindows: true }));

// ランダムな待機時間（ミリ秒）
async function randomDelay(min = 1000, max = 3000): Promise<void> {
  const delay = Math.floor(Math.random() * (max - min) + min);
  await new Promise((resolve) => setTimeout(resolve, delay));
}

// 人間らしく入力
async function humanLikeType(
  page: any,
  selector: string,
  text: string
): Promise<void> {
  await page.waitForSelector(selector);

  for (const char of text) {
    await page.type(selector, char, { delay: Math.random() * 100 + 50 });
    await randomDelay(10, 100);
  }
}

async function loginAndSaveCookie(
  email: string,
  password: string
): Promise<OperationResult> {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--window-size=1280,720",
    ],
  });

  try {
    const page = await browser.newPage();

    // Navigate to Twitter login page
    await page.goto("https://twitter.com/login");
    await randomDelay(1000, 2000);

    // Wait for and fill in username
    await page.waitForSelector('input[autocomplete="username"]');
    await humanLikeType(page, 'input[autocomplete="username"]', email);

    // Click the Next button
    await page.click('div[role="button"]:has-text("Next")');
    await randomDelay(1000, 2000);

    // Wait for and fill in password
    await page.waitForSelector('input[type="password"]');
    await humanLikeType(page, 'input[type="password"]', password);

    // Click the Login button
    await page.click('div[role="button"]:has-text("Log in")');

    // Wait for navigation to complete
    await page.waitForNavigation();
    await randomDelay(2000, 4000);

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
    return {
      success: true,
      message: `Login successful for ${email}`,
      data: { accountId, cookies },
    };
  } catch (error) {
    console.error(`Error during login for ${email}:`, error);
    return {
      success: false,
      message: `Login failed for ${email}`,
      error: error as Error,
    };
  } finally {
    await browser.close();
  }
}

// Main function to process accounts
async function processAccounts(): Promise<void> {
  // Get accounts from environment variables
  // Format: ACCOUNT1_EMAIL=email1@example.com,ACCOUNT1_PASSWORD=pass1,ACCOUNT2_EMAIL=email2@example.com,ACCOUNT2_PASSWORD=pass2
  const accounts: Array<{ email: string; password: string }> = [];

  // Parse environment variables for accounts
  for (let i = 1; ; i++) {
    const emailKey = `ACCOUNT${i}_EMAIL`;
    const passwordKey = `ACCOUNT${i}_PASSWORD`;

    if (process.env[emailKey] && process.env[passwordKey]) {
      accounts.push({
        email: process.env[emailKey] as string,
        password: process.env[passwordKey] as string,
      });
    } else {
      break;
    }
  }

  if (accounts.length === 0) {
    console.log(
      "No accounts found in environment variables. Using default account."
    );
    // Use default account from .env
    if (process.env.TWITTER_USERNAME && process.env.TWITTER_PASSWORD) {
      accounts.push({
        email: process.env.TWITTER_USERNAME,
        password: process.env.TWITTER_PASSWORD,
      });
    } else {
      console.error("No Twitter credentials found in environment variables.");
      return;
    }
  }

  // Process each account
  for (const account of accounts) {
    try {
      const result = await loginAndSaveCookie(account.email, account.password);
      if (result.success) {
        console.log(`Successfully processed account: ${account.email}`);
      } else {
        console.error(
          `Failed to process account: ${account.email}`,
          result.error
        );
      }
    } catch (error) {
      console.error(
        `Unexpected error processing account: ${account.email}`,
        error
      );
    }
  }
}

// Run the script
processAccounts();
