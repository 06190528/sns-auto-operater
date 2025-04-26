import puppeteer from "puppeteer";
import { addExtra } from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import * as dotenv from "dotenv";
import * as path from "path";
import * as fs from "fs";
import * as os from "os";
import { TwitterAccount } from "../src/models/TwitterAccount";
import { FollowUser } from "../types";
import { fetchProfileToStorage, saveProfileToStorage } from "./profile";
import { EnvironmentType, getCurrentEnvironment } from "../utils";
import { Browser } from "puppeteer";

// StealthプラグインでBot検知を回避
const puppeteerExtra = addExtra(puppeteer);
puppeteerExtra.use(StealthPlugin());

// 環境変数を読み込む
dotenv.config();

// 定数
const MAX_FOLLOW_PER_DAY = 50; // 1日の最大フォロー数
const MIN_DELAY = 2000; // アクション間の最小遅延（ミリ秒）
const MAX_DELAY = 5000; // アクション間の最大遅延（ミリ秒）
const SCROLL_DELAY = 1000; // スクロール間の遅延
const UNFOLLOW_AFTER_DAYS = 3; // フォローしてから解除するまでの日数

/**
 * ランダムな遅延を生成する
 */
function randomDelay(min = MIN_DELAY, max = MAX_DELAY): Promise<void> {
  const delay = Math.floor(Math.random() * (max - min + 1)) + min;
  console.log(`[randomDelay] ${delay}ms待機します`);
  return new Promise((resolve) => setTimeout(resolve, delay));
}

/**
 * Twitter自動操作クラス
 */
export class TwitterAutoOperator {
  private account: TwitterAccount;
  private browser: Browser | null = null;
  private userDataDir: string | null = null;
  private isProfileLoaded = false;

  /**
   * コンストラクタ
   * @param account TwitterAccountインスタンス
   */
  constructor(account: TwitterAccount) {
    this.account = account;
  }

  /**
   * ブラウザセッションを初期化する
   */
  async initialize(): Promise<boolean> {
    try {
      console.log(
        `[initialize] ${this.account.email}のセッションを初期化します`
      );

      // プロファイルを取得または新規作成
      if (this.account.profilePath) {
        console.log(
          `[initialize] 既存のプロファイルを復元します: ${this.account.profilePath}`
        );
        this.userDataDir = await fetchProfileToStorage(this.account);

        if (this.userDataDir) {
          this.isProfileLoaded = true;
          console.log(
            `[initialize] プロファイルの復元に成功しました: ${this.userDataDir}`
          );
        } else {
          console.log(
            `[initialize] プロファイルの復元に失敗しました。新しいプロファイルを作成します`
          );
          await this.createNewUserDataDir();
        }
      } else {
        console.log(`[initialize] 新しいプロファイルを作成します（初回実行）`);
        await this.createNewUserDataDir();
      }

      // Puppeteerを起動（headlessではない）
      this.browser = await puppeteerExtra.launch({
        headless: false, // Headlessモードを無効化（Bot検知対策）
        userDataDir: this.userDataDir || undefined,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-infobars",
          "--window-size=1366,768",
          "--disable-blink-features=AutomationControlled", // 自動化検出を無効化
        ],
        defaultViewport: null,
      });

      // プロファイルを復元できた場合は自動ログインを検証
      if (this.isProfileLoaded) {
        console.log(
          `[initialize] 復元したプロファイルでログイン状態を検証します`
        );
        const isLoggedIn = await this.verifyLoginStatus();

        if (isLoggedIn) {
          console.log(
            `[initialize] 既存のプロファイルでログイン状態が確認できました`
          );
          return true;
        } else {
          console.log(
            `[initialize] 復元したプロファイルでのログインに失敗しました。新規ログインを試みます`
          );

          // ブラウザを一旦閉じる
          await this.close();

          // 新しいプロファイルディレクトリを作成
          await this.createNewUserDataDir();

          // ブラウザを再起動
          this.browser = await puppeteerExtra.launch({
            headless: false,
            userDataDir: this.userDataDir || undefined,
            args: [
              "--no-sandbox",
              "--disable-setuid-sandbox",
              "--disable-infobars",
              "--window-size=1366,768",
              "--disable-blink-features=AutomationControlled",
            ],
            defaultViewport: null,
          });

          // 新規ログイン
          const loggedIn = await this.login();
          if (!loggedIn) {
            console.error(`[initialize] 新規ログインに失敗しました`);
            await this.close();
            return false;
          }

          // ログイン成功後はプロファイルを保存
          console.log(`[initialize] 新しいプロファイルを保存します`);
          await this.saveProfile();
          return true;
        }
      } else {
        // 初回実行またはプロファイル復元に失敗した場合は新規ログイン
        const loggedIn = await this.login();
        if (!loggedIn) {
          console.error(`[initialize] ログインに失敗しました`);
          await this.close();
          return false;
        }

        // ログイン成功後はプロファイルを保存
        console.log(`[initialize] 新しいプロファイルを保存します`);
        await this.saveProfile();
        return true;
      }
    } catch (error) {
      console.error(`[initialize] 初期化中にエラーが発生しました:`, error);
      await this.close();
      return false;
    }
  }

  /**
   * 新しいユーザーデータディレクトリを作成する
   */
  private async createNewUserDataDir(): Promise<void> {
    this.userDataDir = path.join(os.tmpdir(), `twitter-profile-${Date.now()}`);
    fs.mkdirSync(this.userDataDir, { recursive: true });
    this.isProfileLoaded = false;
  }

  /**
   * ログイン状態を検証する
   * Twitterのホーム画面にアクセスして、ログイン状態かを確認
   */
  private async verifyLoginStatus(): Promise<boolean> {
    try {
      if (!this.browser) {
        console.error(`[verifyLoginStatus] ブラウザが初期化されていません`);
        return false;
      }

      // 新しいページを開く
      const page = await this.browser.newPage();

      try {
        // Twitterのホーム画面にアクセス
        console.log(
          `[verifyLoginStatus] ログイン状態を検証するためにTwitterホームにアクセスします`
        );
        await page.goto("https://twitter.com/home", {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });

        // 10秒間待機してログイン状態を確認
        console.log(
          `[verifyLoginStatus] 10秒間待機してページの変化を観察します`
        );
        await new Promise((resolve) => setTimeout(resolve, 10000));

        // 現在のURLを取得
        const currentUrl = page.url();
        console.log(`[verifyLoginStatus] 現在のURL: ${currentUrl}`);

        // ログイン判定：ログインページにリダイレクトされていないか確認
        const isLoggedIn =
          !currentUrl.includes("/login") &&
          (currentUrl.includes("/home") ||
            (await page.$("a[aria-label='Home']")) !== null);

        if (isLoggedIn) {
          console.log(`[verifyLoginStatus] ログイン状態が確認できました`);
        } else {
          console.log(
            `[verifyLoginStatus] ログインページにリダイレクトされました。ログインが必要です`
          );
        }

        // ページを閉じる
        await page.close();
        return isLoggedIn;
      } catch (error) {
        console.error(
          `[verifyLoginStatus] ログイン状態検証中にエラーが発生しました:`,
          error
        );
        await page.close();
        return false;
      }
    } catch (error) {
      console.error(`[verifyLoginStatus] エラーが発生しました:`, error);
      return false;
    }
  }

  /**
   * Twitterにログインする（初回実行時のみ）
   */
  private async login(): Promise<boolean> {
    try {
      if (!this.browser) {
        console.error(`[login] ブラウザが初期化されていません`);
        return false;
      }

      console.log(`[login] ${this.account.email}でログインします`);

      // 新しいページを開く
      const page = await this.browser.newPage();

      // Twitterのログインページに移動
      await page.goto("https://twitter.com/login", {
        waitUntil: "networkidle2",
      });

      // ログインフォームが表示されるまで待機
      await page.waitForSelector('input[name="text"]', {
        visible: true,
        timeout: 30000,
      });

      // メールアドレスを入力
      await page.type('input[name="text"]', this.account.email);
      await randomDelay();

      // 次へボタンをクリック
      const nextButton = await page.$('div[role="button"]:has-text("Next")');
      if (nextButton) {
        await nextButton.click();
      } else {
        console.error(`[login] 次へボタンが見つかりません`);
        await page.close();
        return false;
      }

      // パスワード入力フィールドが表示されるまで待機
      await page.waitForSelector('input[name="password"]', {
        visible: true,
        timeout: 30000,
      });
      await randomDelay(500, 1000);

      // パスワードを入力
      await page.type('input[name="password"]', this.account.password);
      await randomDelay();

      // ログインボタンをクリック
      const loginButton = await page.$('div[role="button"]:has-text("Log in")');
      if (loginButton) {
        await loginButton.click();
      } else {
        console.error(`[login] ログインボタンが見つかりません`);
        await page.close();
        return false;
      }

      // ホーム画面が表示されるまで待機
      await page.waitForSelector('a[aria-label="Home"]', { timeout: 60000 });
      console.log(`[login] ${this.account.email}でログインに成功しました`);

      // タブを閉じてブラウザセッションを維持
      await page.close();
      return true;
    } catch (error) {
      console.error(`[login] ログイン中にエラーが発生しました:`, error);
      return false;
    }
  }

  /**
   * プロファイルをFirebase Storageに保存する
   */
  async saveProfile(): Promise<boolean> {
    try {
      if (!this.browser || !this.userDataDir) {
        console.error(
          `[saveProfile] ブラウザまたはプロファイルディレクトリが初期化されていません`
        );
        return false;
      }

      console.log(
        `[saveProfile] プロファイルを保存します: ${this.userDataDir}`
      );
      const result = await saveProfileToStorage(this.userDataDir, this.account);

      if (result) {
        console.log(`[saveProfile] プロファイルの保存に成功しました`);
        this.isProfileLoaded = true;
      } else {
        console.error(`[saveProfile] プロファイルの保存に失敗しました`);
      }

      return result;
    } catch (error) {
      console.error(
        `[saveProfile] プロファイル保存中にエラーが発生しました:`,
        error
      );
      return false;
    }
  }

  /**
   * ブラウザを閉じる
   */
  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}
