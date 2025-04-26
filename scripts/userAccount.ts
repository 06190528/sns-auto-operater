import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import AnonymizeUAPlugin from "puppeteer-extra-plugin-anonymize-ua";
import { TwitterAccount, TwitterUserProfile, OperationResult } from "../types";
import { loginUsingCookie } from "./loginWithCookies";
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

/**
 * ユーザープロファイル情報を取得する
 * @param accountId 自分のアカウントID
 * @param targetUsername 対象ユーザーのユーザー名
 * @returns ユーザープロファイル情報
 */
export async function getUserProfile(
  accountId: string,
  targetUsername: string
): Promise<OperationResult & { profile?: TwitterUserProfile }> {
  // ログインしてブラウザセッションを取得
  const loginResult = await loginUsingCookie(accountId);

  if (!loginResult.success || !loginResult.session) {
    return {
      success: false,
      message: `Failed to login: ${loginResult.message}`,
    };
  }

  const { page, browser } = loginResult.session;

  try {
    // ユーザーのプロフィールページに移動
    await page.goto(`https://twitter.com/${targetUsername}`);
    await randomDelay(2000, 3000);

    // プロフィール情報を取得
    const profile = await page.evaluate((username: string) => {
      // 表示名を取得
      const displayNameElement = document.querySelector(
        'div[data-testid="UserName"] span'
      );
      const displayName = displayNameElement
        ? displayNameElement.textContent || ""
        : "";

      // フォロワー数と、フォロー中の数を取得
      const statsElements = document.querySelectorAll(
        'a[href*="followers"] span, a[href*="following"] span'
      );
      let followersCount = 0;
      let followingCount = 0;

      if (statsElements.length >= 2) {
        // フォロワー数（通常最初の要素）
        const followersText = statsElements[0].textContent || "0";
        followersCount = parseInt(followersText.replace(/[^0-9]/g, "")) || 0;

        // フォロー中の数（通常2番目の要素）
        const followingText = statsElements[1].textContent || "0";
        followingCount = parseInt(followingText.replace(/[^0-9]/g, "")) || 0;
      }

      // BIOを取得
      const bioElement = document.querySelector(
        '[data-testid="UserDescription"]'
      );
      const bio = bioElement ? bioElement.textContent || "" : "";

      // フォローボタンの状態を確認
      const followButton = document.querySelector(
        '[data-testid="followButton"]'
      );
      const unfollowButton = document.querySelector(
        '[data-testid="unfollowButton"]'
      );

      // 自分がこのユーザーをフォローしているか
      const isFollowedByMe = !!unfollowButton;

      // このユーザーが自分をフォローしているか（これは正確に判断するのが難しい場合があります）
      // 通常、プロフィールページにはこの情報が直接表示されていない場合があります
      const followsYouElement = document.querySelector(
        'span:contains("Follows you")'
      );
      const isFollowingMe = !!followsYouElement;

      return {
        username,
        displayName,
        bio,
        followersCount,
        followingCount,
        isFollowingMe,
        isFollowedByMe,
      };
    }, targetUsername);

    await browser.close();

    return {
      success: true,
      message: `Successfully retrieved profile for ${targetUsername}`,
      profile,
    };
  } catch (error) {
    console.error(`Error getting profile for ${targetUsername}:`, error);
    await browser.close();
    return {
      success: false,
      message: `Error getting profile for ${targetUsername}`,
      error: error as Error,
    };
  }
}

// テスト用
if (require.main === module) {
  const accountId = process.env.TEST_ACCOUNT_ID || "";
  const targetUsername = process.env.TEST_TARGET_USERNAME || "elonmusk";

  if (!accountId) {
    console.error("TEST_ACCOUNT_ID environment variable is not set");
    process.exit(1);
  }

  getUserProfile(accountId, targetUsername)
    .then((result) => {
      console.log("Result:", JSON.stringify(result, null, 2));
    })
    .catch((error) => {
      console.error("Error:", error);
    });
}
