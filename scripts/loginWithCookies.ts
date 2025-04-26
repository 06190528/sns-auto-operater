import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import AnonymizeUAPlugin from "puppeteer-extra-plugin-anonymize-ua";
import { getCookies, loadAccountData } from "../firebase/firestoreClient";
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

interface BrowserSession {
  page: any;
  browser: any;
}

async function loginUsingCookie(
  accountId: string
): Promise<OperationResult & { session?: BrowserSession }> {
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

    // Get account data
    const accountData = await loadAccountData(accountId);
    if (!accountData) {
      await browser.close();
      return {
        success: false,
        message: `Account ${accountId} not found in Firestore`,
      };
    }

    // Get cookies from Firestore
    const cookies = await getCookies(accountId);

    if (!cookies) {
      await browser.close();
      return {
        success: false,
        message: `No cookies found for account ${accountId}`,
      };
    }

    // Set cookies
    await page.setCookie(...cookies);

    // Navigate to Twitter
    await page.goto("https://twitter.com/home");
    await randomDelay(2000, 3000);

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
    await randomDelay(5000, 10000);

    return {
      success: true,
      message: `Successfully logged in with cookies for account: ${accountData.email}`,
      session: { page, browser },
    };
  } catch (error) {
    console.error(
      `Error during login with cookies for account ${accountId}:`,
      error
    );
    await browser.close();
    return {
      success: false,
      message: `Error during login with cookies for account ${accountId}`,
      error: error as Error,
    };
  }
}

// Main function to process accounts
async function processAccounts(): Promise<void> {
  // Get account IDs from environment variables
  // Format: ACCOUNT_IDS=account1,account2,account3
  let accountIds: string[] = [];

  if (process.env.ACCOUNT_IDS) {
    accountIds = process.env.ACCOUNT_IDS.split(",");
  } else {
    // If no specific accounts are specified, try to use the default account
    if (process.env.TWITTER_USERNAME) {
      accountIds = [process.env.TWITTER_USERNAME.split("@")[0]];
    } else {
      console.error("No account IDs found in environment variables.");
      return;
    }
  }

  // Process each account
  for (const accountId of accountIds) {
    try {
      const result = await loginUsingCookie(accountId);
      if (result.success) {
        console.log(`Successfully processed account: ${accountId}`);
        // If you need to do something with the session, you can use result.session here

        // Make sure to close the browser when done
        if (result.session) {
          await result.session.browser.close();
        }
      } else {
        console.error(
          `Failed to process account: ${accountId}`,
          result.error || result.message
        );
      }
    } catch (error) {
      console.error(`Unexpected error processing account: ${accountId}`, error);
    }
  }
}

// Export the main function for use in other scripts
export { loginUsingCookie };

// Run the script if it's called directly
if (require.main === module) {
  processAccounts().catch((error) => {
    console.error("Error in main process:", error);
  });
}
