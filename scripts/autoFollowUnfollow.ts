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
import { Browser, Page } from "puppeteer";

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
 * テキストでボタンを検索してクリックする
 * @param page Puppeteerのページオブジェクト
 * @param buttonText 検索するボタンのテキスト
 * @param selector 検索対象の要素セレクタ
 * @returns 成功したかどうか
 */
async function findAndClickButtonByText(
  page: Page,
  buttonText: string,
  selector: string = 'div[role="button"]'
): Promise<boolean> {
  try {
    // セレクタが読み込まれるまで待機
    await page.waitForSelector(selector, {
      visible: true,
      timeout: 30000,
    });

    // すべての要素を取得
    const elements = await page.$$(selector);
    console.log(
      `[findAndClickButtonByText] ${elements.length}個の「${selector}」要素が見つかりました`
    );

    // 特定のテキストを持つ要素を探す
    for (const element of elements) {
      const text = await page.evaluate(
        (el: Element) => el.textContent,
        element
      );
      if (text && text.trim() === buttonText) {
        console.log(
          `[findAndClickButtonByText] 「${buttonText}」ボタンが見つかりました`
        );
        await element.click();
        return true;
      }
    }

    console.error(
      `[findAndClickButtonByText] 「${buttonText}」ボタンが見つかりません`
    );
    return false;
  } catch (error) {
    console.error(`[findAndClickButtonByText] エラーが発生しました:`, error);
    return false;
  }
}

/**
 * テキストを含むボタンを検索してクリックする（role属性に基づく改良版）
 * @param page Puppeteerのページオブジェクト
 * @param textContents 検索するボタンのテキスト（一部でも一致する）
 * @returns 成功したかどうか
 */
async function findAndClickButtonByTextContent(
  page: Page,
  textContents: string[]
): Promise<boolean> {
  try {
    // ボタン要素を探す
    const buttonSelector = 'button[role="button"], div[role="button"]';
    await page.waitForSelector(buttonSelector, {
      visible: true,
      timeout: 10000,
    });

    // ページ上のすべてのボタン要素を取得
    const buttons = await page.$$(buttonSelector);
    console.log(
      `[findAndClickButtonByTextContent] ${buttons.length}個のボタン要素が見つかりました`
    );

    // ボタンのテキストを確認し、指定したテキストが含まれているものをクリック
    for (const button of buttons) {
      const buttonText = await page.evaluate((el) => el.textContent, button);

      // いずれかのテキストが含まれているか確認
      const matchedText = textContents.find(
        (text) => buttonText && buttonText.includes(text)
      );

      if (matchedText) {
        console.log(
          `[findAndClickButtonByTextContent] 「${matchedText}」を含むボタンが見つかりました。クリックします...`
        );
        await button.click();
        return true;
      }
    }

    console.log(
      `[findAndClickButtonByTextContent] 指定したテキストを含むボタンが見つかりませんでした: ${textContents.join(
        ", "
      )}`
    );
    return false;
  } catch (error) {
    console.error(
      `[findAndClickButtonByTextContent] エラーが発生しました:`,
      error
    );
    return false;
  }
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
      await page.goto("https://x.com/i/flow/login", {
        waitUntil: "networkidle2",
      });
      await randomDelay(1000, 2000);

      console.log(`[login] ログインページを読み込みました`);

      // メールアドレス入力ダイアログが表示されるまで待機
      const emailModalSelector =
        'div[aria-labelledby="modal-header"][role="dialog"]';
      await page.waitForSelector(emailModalSelector, {
        visible: true,
        timeout: 300000,
      });
      console.log(`[login] メールアドレス入力ダイアログが表示されました`);
      await randomDelay(1000, 2000);

      // メールアドレス入力フィールドを探す
      const emailInput = await page.$(
        'input[autocapitalize="none"][name="text"]'
      );
      if (!emailInput) {
        console.error(`[login] メールアドレス入力フィールドが見つかりません`);
        await page.close();
        return false;
      }

      // メールアドレスをランダムな速度で入力
      console.log(`[login] メールアドレスを入力します: ${this.account.email}`);
      await emailInput.type("gangtapi101@gmail.com", {
        delay: Math.floor(Math.random() * 100) + 50,
      });
      await randomDelay(800, 1500);

      // 次へボタンを探して「Next」または「次へ」をクリック
      console.log(`[login] 次へ/Nextボタンを探しています...`);
      const isNextClicked = await findAndClickButtonByTextContent(page, [
        "Next",
        "次へ",
      ]);
      if (!isNextClicked) {
        console.error(`[login] 次へボタンのクリックに失敗しました`);
        await page.close();
        return false;
      }
      await randomDelay(2000, 3000);

      // ユーザー名または電話番号を確認するダイアログが表示される場合がある
      try {
        // ダイアログが表示されるまで待機（タイムアウトを短めに設定）
        console.log(`[login] ユーザー名/電話番号確認ダイアログを確認中...`);
        await page.waitForFunction(
          () => {
            const inputs = Array.from(
              document.querySelectorAll(
                'input[autocapitalize="none"][name="text"]'
              )
            );
            const visibleInput = inputs.find(
              (input) =>
                window.getComputedStyle(input).display !== "none" &&
                input.getAttribute("value") === ""
            );

            // ダイアログテキストを確認
            const dialogTexts = document.querySelectorAll(
              'span[class*="css-1jxf684"]'
            );
            let hasPhoneOrUsername = false;
            dialogTexts.forEach((span) => {
              const text = span.textContent || "";
              if (
                text.includes("電話番号") ||
                text.includes("ユーザー名") ||
                text.includes("Phone") ||
                text.includes("Username")
              ) {
                hasPhoneOrUsername = true;
              }
            });

            return visibleInput && hasPhoneOrUsername;
          },
          { timeout: 5000 }
        );

        console.log(
          `[login] ユーザー名/電話番号の入力フォームが見つかりました`
        );

        // 入力フィールドを取得して名前を入力
        const usernameInput = await page.$(
          'input[autocapitalize="none"][name="text"]:not([value])'
        );
        if (usernameInput) {
          console.log(
            `[login] ユーザー名/電話番号を入力します: ${this.account.name}`
          );
          await usernameInput.type(this.account.name, {
            delay: Math.floor(Math.random() * 100) + 50,
          });
          await randomDelay(800, 1500);

          // 次へボタンをクリック
          console.log(`[login] ユーザー名入力後の次へボタンを探しています...`);
          const isNextClicked = await findAndClickButtonByTextContent(page, [
            "Next",
            "次へ",
          ]);
          if (!isNextClicked) {
            console.error(
              `[login] ユーザー名確認後の次へボタンのクリックに失敗しました`
            );
            // 失敗してもプロセスは続行（この段階はオプショナルかもしれないため）
          }
          await randomDelay(2000, 3000);
        }
      } catch (error) {
        console.log(
          `[login] ユーザー名/電話番号の確認ダイアログはスキップされました`
        );
        // エラーを無視して続行（このダイアログが表示されない場合もあるため）
      }

      // パスワード入力フィールドが表示されるまで待機
      console.log(`[login] パスワード入力ダイアログを待機しています`);
      const passwordModalSelector =
        'div[aria-labelledby="modal-header"][role="dialog"]';
      await page.waitForSelector(passwordModalSelector, {
        visible: true,
        timeout: 300000,
      });
      await randomDelay(1000, 2000);

      // パスワード入力フィールドを探す
      const passwordInput = await page.$('input[name="password"]');
      if (!passwordInput) {
        console.error(`[login] パスワード入力フィールドが見つかりません`);
        await page.close();
        return false;
      }

      // パスワードをランダムな速度で入力
      console.log(`[login] パスワードを入力します`);
      await passwordInput.type(this.account.password, {
        delay: Math.floor(Math.random() * 100) + 50,
      });
      await randomDelay(1000, 2000);

      // ログインボタンを探して「Log in」または「ログイン」をクリック
      console.log(`[login] ログインボタンを探しています...`);
      const isLoginClicked = await findAndClickButtonByTextContent(page, [
        "Log in",
        "ログイン",
      ]);
      if (!isLoginClicked) {
        console.error(`[login] ログインボタンのクリックに失敗しました`);
        await page.close();
        return false;
      }

      // ホーム画面が表示されるまで待機
      console.log(`[login] ホーム画面の表示を待機しています...`);
      await page.waitForSelector('a[aria-label="Home"]', { timeout: 60000 });
      console.log(`[login] ${this.account.email}でログインに成功しました`);

      // 成功確認のために少し待機
      await randomDelay(30000, 50000);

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
