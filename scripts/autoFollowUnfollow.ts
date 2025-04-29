import puppeteer, { Browser, Page, PuppeteerLaunchOptions } from "puppeteer";
import { addExtra } from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import AnonymizeUAPlugin from "puppeteer-extra-plugin-anonymize-ua";
import * as dotenv from "dotenv";
import * as path from "path";
import * as fs from "fs";
import * as os from "os";
import { TwitterAccount } from "../src/models/TwitterAccount";
import { FollowUser } from "../types";
import { fetchProfileToStorage, saveProfileToStorage } from "./profile";
import { EnvironmentType, getCurrentEnvironment } from "../utils";
import { generateProfilePath } from "./userAccount";

// StealthプラグインでBot検知を回避（強化設定）
const puppeteerExtra = addExtra(puppeteer);
// 通常のステルスプラグインを使用
puppeteerExtra.use(StealthPlugin());
// ユーザーエージェントを匿名化（より一般的なブラウザに見せる）
puppeteerExtra.use(AnonymizeUAPlugin());

// 環境変数を読み込む
dotenv.config();

// Puppeteer のキャッシュパスを設定
process.env.PUPPETEER_CACHE_DIR = path.join(
  __dirname,
  "..",
  ".cache",
  "puppeteer"
);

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

// Launch Optionsの型を修正する
interface LaunchOptions extends PuppeteerLaunchOptions {
  defaultViewport: null;
  userDataDir?: string;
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
      if (generateProfilePath(this.account)) {
        console.log(
          `[initialize] 既存のプロファイルを復元します: ${generateProfilePath(
            this.account
          )}`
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
      console.log(
        `[initialize] ブラウザを起動します。userDataDir: ${this.userDataDir}`
      );

      // リアルなブラウザ設定
      const browserArgs = [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-infobars",
        "--window-size=1366,768",
        "--disable-blink-features=AutomationControlled", // 自動化検出を無効化
        "--disable-extensions",
        "--disable-component-extensions-with-background-pages",
        "--disable-default-apps",
        "--disable-features=TranslateUI,BlinkGenPropertyTrees",
        "--disable-background-networking",
        "--disable-background-timer-throttling",
        "--disable-backgrounding-occluded-windows",
        "--disable-breakpad",
        "--disable-client-side-phishing-detection",
        "--disable-hang-monitor",
        "--disable-prompt-on-repost",
        "--disable-sync",
        "--disable-translate",
        "--metrics-recording-only",
        "--no-first-run",
        "--safebrowsing-disable-auto-update",
        "--password-store=basic",
        "--use-mock-keychain",
      ];

      // 現在の環境を取得
      const environment = getCurrentEnvironment();
      console.log(`[initialize] 現在の環境: ${environment}`);

      // ブラウザオプション
      const launchOptions: LaunchOptions = {
        headless: false, // Headlessモードを無効化（Bot検知対策）
        userDataDir: this.userDataDir || undefined,
        args: browserArgs,
        defaultViewport: null,
        ignoreDefaultArgs: ["--enable-automation"],
      };

      // 開発環境の場合は、ローカルのChromeを使用
      if (environment === EnvironmentType.LOCAL) {
        // OSに基づいてローカルのChromeパスを検出する
        const chromePath = this.findLocalChromePath();
        if (chromePath) {
          console.log(`[initialize] Chromeパスを設定: ${chromePath}`);
          launchOptions.executablePath = chromePath;
        }
      } else {
        // 本番環境（Render）では設定を変えない - デフォルトまたはRenderのChrome自動検出に任せる
        console.log(`[initialize] 本番環境のChromeを使用します`);
      }

      this.browser = await puppeteerExtra.launch(launchOptions);
      console.log(`[initialize] ブラウザの起動に成功しました`);

      // ブラウザ起動後にuserDataDirの内容を確認
      if (this.userDataDir && fs.existsSync(this.userDataDir)) {
        const dirContents = fs.readdirSync(this.userDataDir);
        console.log(
          `[initialize] ブラウザ起動後のuserDataDir内容: ${JSON.stringify(
            dirContents
          )}`
        );
        console.log(
          `[initialize] ブラウザ起動後のuserDataDir項目数: ${dirContents.length}`
        );
      } else {
        console.error(
          `[initialize] ブラウザ起動後にuserDataDirが存在しません: ${this.userDataDir}`
        );
      }

      // 全てのページにリアルなユーザー設定を適用
      const pages = await this.browser.pages();
      for (const page of pages) {
        await this.applyHumanBehavior(page);
      }

      // プロファイルを復元できた場合は自動ログインを検証
      if (this.isProfileLoaded) {
        console.log(
          `[initialize] 復元したプロファイルでログイン状態を検証します`
        );
        const isLoggedIn = await this.verifyLoginStatus();

        console.log(`[initialize] ログイン状態: ${isLoggedIn}`);
        // if (isLoggedIn) {
        //   console.log(
        //     `[initialize] 既存のプロファイルでログイン状態が確認できました`
        //   );
        //   return true;
        // } else {
        //   console.log(
        //     `[initialize] 復元したプロファイルでのログインに失敗しました。新規ログインを試みます`
        //   );

        //   // ブラウザを一旦閉じる
        //   await this.close();

        //   // 新しいプロファイルディレクトリを作成
        //   await this.createNewUserDataDir();

        //   // ブラウザを再起動
        //   const launchOptions: LaunchOptions = {
        //     headless: false,
        //     userDataDir: this.userDataDir || undefined,
        //     args: [
        //       "--no-sandbox",
        //       "--disable-setuid-sandbox",
        //       "--disable-infobars",
        //       "--window-size=1366,768",
        //       "--disable-blink-features=AutomationControlled",
        //     ],
        //     defaultViewport: null,
        //   };

        //   // OS に応じたChrome実行パスを設定
        //   const environment = getCurrentEnvironment();
        //   if (environment === EnvironmentType.LOCAL) {
        //     const chromePath = this.findLocalChromePath();
        //     if (chromePath) {
        //       console.log(`[initialize] Chromeパスを設定: ${chromePath}`);
        //       launchOptions.executablePath = chromePath;
        //     }
        //   }

        //   this.browser = await puppeteerExtra.launch(launchOptions);

        //   // 新規ログイン
        //   const loggedIn = await this.login();
        //   if (!loggedIn) {
        //     console.error(`[initialize] 新規ログインに失敗しました`);
        //     await this.close();
        //     return false;
        //   }

        //   // ログイン成功後はプロファイルを保存
        //   console.log(`[initialize] 新しいプロファイルを保存します`);

        //   // プロファイル保存前にuserDataDirの内容を確認
        //   if (this.userDataDir && fs.existsSync(this.userDataDir)) {
        //     const dirContents = fs.readdirSync(this.userDataDir);
        //     console.log(
        //       `[initialize] プロファイル保存前のuserDataDir内容: ${JSON.stringify(
        //         dirContents
        //       )}`
        //     );
        //     console.log(
        //       `[initialize] プロファイル保存前のuserDataDir項目数: ${dirContents.length}`
        //     );
        //   }

        //   await this.saveProfile();
        //   return true;
        // }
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

        // プロファイル保存前にuserDataDirの内容を確認
        if (this.userDataDir && fs.existsSync(this.userDataDir)) {
          const dirContents = fs.readdirSync(this.userDataDir);
          console.log(
            `[initialize] プロファイル保存前のuserDataDir内容: ${JSON.stringify(
              dirContents
            )}`
          );
          console.log(
            `[initialize] プロファイル保存前のuserDataDir項目数: ${dirContents.length}`
          );
        }

        await this.saveProfile();
        return true;
      }
    } catch (error) {
      console.error(`[initialize] 初期化中にエラーが発生しました:`, error);
      await this.close();
      return false;
    }
    return false;
  }

  /**
   * 新しいユーザーデータディレクトリを作成する
   */
  private async createNewUserDataDir(): Promise<void> {
    this.userDataDir = path.join(os.tmpdir(), `twitter-profile-${Date.now()}`);
    console.log(
      `[createNewUserDataDir] 新しいユーザーデータディレクトリを作成します: ${this.userDataDir}`
    );
    fs.mkdirSync(this.userDataDir, { recursive: true });

    // ディレクトリが正しく作成されたか確認
    if (fs.existsSync(this.userDataDir)) {
      console.log(
        `[createNewUserDataDir] ディレクトリの作成に成功しました: ${this.userDataDir}`
      );

      // 作成直後のディレクトリの内容を確認
      const dirContents = fs.readdirSync(this.userDataDir);
      console.log(
        `[createNewUserDataDir] ディレクトリの内容: ${JSON.stringify(
          dirContents
        )}`
      );
      console.log(
        `[createNewUserDataDir] ディレクトリ内のアイテム数: ${dirContents.length}`
      );
    } else {
      console.error(
        `[createNewUserDataDir] ディレクトリの作成に失敗しました: ${this.userDataDir}`
      );
    }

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
        timeout: 30000,
      });
      console.log(`[login] メールアドレス入力ダイアログが表示されました`);
      await randomDelay(1000, 2000);

      await page.waitForSelector('input[name="text"]', {
        visible: true,
        timeout: 3000000,
      });
      // メールアドレス入力フィールドを探す
      const emailInput = await page.$('input[name="text"]');
      if (!emailInput) {
        console.error(`[login] メールアドレス入力フィールドが見つかりません`);
        await page.close();
        return false;
      }

      // メールアドレスをランダムな速度で入力
      console.log(`[login] メールアドレスを入力します: ${this.account.email}`);
      await emailInput.type(this.account.email, {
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
        // ダイアログが表示されるまで少し待機
        await randomDelay(1000, 2000);
        console.log(`[login] ユーザー名/電話番号確認ダイアログを確認中...`);

        const usernameDialogSelector =
          'div[aria-labelledby="modal-header"][role="dialog"]';
        await page.waitForSelector(usernameDialogSelector, {
          visible: true,
          timeout: 30000,
        });

        const usernameDialog = await page.$(usernameDialogSelector);
        if (!usernameDialog) {
          console.error(
            `[login] ユーザー名/電話番号確認ダイアログが見つかりません`
          );
          await page.close();
          return false;
        }
        // 「電話番号またはユーザー名」のヘッダーと対応する入力フィールドを探す
        try {
          // h1タグ内の「電話番号またはユーザー名」テキストを探す
          const usernameHeaderVisible = await usernameDialog.evaluate(() => {
            const spans = document.querySelectorAll('h1[dir="ltr"] span');
            // NodeListをArrayに変換してから操作
            return Array.from(spans).some((span) => {
              const text = span.textContent || "";
              return (
                text.includes("電話番号") ||
                text.includes("ユーザー名") ||
                text.includes("Phone") ||
                text.includes("username")
              );
            });
          });

          if (usernameHeaderVisible) {
            console.log(
              `[login] 「電話番号またはユーザー名」ヘッダーが見つかりました`
            );

            // 入力フィールドを探す（直接name="text"属性を指定）
            await usernameDialog.waitForSelector('input[name="text"]', {
              visible: true,
              timeout: 5000,
            });

            const usernameInput = await usernameDialog.$('input[name="text"]');
            if (usernameInput) {
              console.log(
                `[login] ユーザー名/電話番号入力フィールドが見つかりました`
              );

              // フィールドをクリアして確実に入力できるようにする
              await usernameInput.click({ clickCount: 3 });
              await usernameInput.press("Backspace");
              await randomDelay(300, 600);

              console.log(
                `[login] ユーザー名/電話番号を入力します: ${this.account.name}`
              );
              await usernameInput.type(this.account.name, {
                delay: Math.floor(Math.random() * 100) + 50,
              });
              await randomDelay(800, 1500);

              // 次へボタンをクリック
              console.log(
                `[login] ユーザー名入力後の次へボタンを探しています...`
              );
              const isNextClicked = await findAndClickButtonByTextContent(
                page,
                ["Next", "次へ"]
              );
              if (!isNextClicked) {
                console.error(
                  `[login] ユーザー名確認後の次へボタンのクリックに失敗しました`
                );
                // 失敗してもプロセスは続行
              }
              await randomDelay(2000, 3000);
            } else {
              console.log(`[login] 入力フィールドが見つかりませんでした`);
            }
          } else {
            console.log(
              `[login] 「電話番号またはユーザー名」ヘッダーは表示されていません`
            );
          }
        } catch (error) {
          console.log(
            `[login] ユーザー名/電話番号確認ステップはスキップされました: ${error}`
          );
        }
      } catch (error) {
        // 例外が発生した場合はダイアログが存在しないものとして処理を継続
        console.log(
          `[login] ユーザー名/電話番号の確認ダイアログ処理中にエラーが発生: ${error}`
        );
      }

      // パスワード入力フィールドが表示されるまで待機
      console.log(`[login] パスワード入力フィールドを探しています...`);

      // 直接パスワード入力フィールドを待機する（モーダルダイアログの検索をスキップ）
      try {
        await page.waitForSelector('input[name="password"]', {
          visible: true,
          timeout: 30000,
        });
        console.log(`[login] パスワード入力フィールドが見つかりました`);
        await randomDelay(1000, 2000);
      } catch (error) {
        console.error(
          `[login] パスワード入力フィールドの待機中にエラーが発生しました: ${error}`
        );
        await page.close();
        return false;
      }

      await page.waitForSelector('input[name="password"]', {
        visible: true,
        timeout: 3000000,
      });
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
      await randomDelay(3000, 5000);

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

      // プロファイル保存前の詳細なディレクトリ情報を確認
      if (fs.existsSync(this.userDataDir)) {
        const dirContents = fs.readdirSync(this.userDataDir);
        console.log(
          `[saveProfile] ディレクトリの内容: ${JSON.stringify(dirContents)}`
        );
        console.log(
          `[saveProfile] ディレクトリ内のアイテム数: ${dirContents.length}`
        );

        // Chromeプロファイルに重要なサブディレクトリがあるか確認
        const hasDefaultDir = dirContents.includes("Default");
        const hasProfileDir = dirContents.some((item) =>
          item.startsWith("Profile")
        );
        console.log(
          `[saveProfile] Defaultディレクトリの存在: ${hasDefaultDir}`
        );
        console.log(
          `[saveProfile] Profileディレクトリの存在: ${hasProfileDir}`
        );

        // DefaultディレクトリやProfileディレクトリが存在する場合、そのサイズを確認
        if (hasDefaultDir) {
          const defaultPath = path.join(this.userDataDir, "Default");
          const defaultContents = fs.readdirSync(defaultPath);
          console.log(
            `[saveProfile] Defaultディレクトリの内容数: ${defaultContents.length}`
          );
        }
      } else {
        console.error(
          `[saveProfile] ディレクトリが存在しません: ${this.userDataDir}`
        );
        return false;
      }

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

  /**
   * ページに人間らしい振る舞いのための設定を適用する
   * @param page Puppeteerのページオブジェクト
   */
  private async applyHumanBehavior(page: Page): Promise<void> {
    try {
      // ブラウザのfingerprint偽装
      await page.evaluateOnNewDocument(() => {
        // ユーザーエージェントの偽装
        Object.defineProperty(navigator, "userAgent", {
          get: () =>
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
        });

        // プラットフォーム偽装
        Object.defineProperty(navigator, "platform", {
          get: () => "MacIntel",
        });

        // 言語設定のランダム化
        Object.defineProperty(navigator, "language", {
          get: () => "en-US",
        });
        Object.defineProperty(navigator, "languages", {
          get: () => ["en-US", "en", "ja"],
        });

        // 画面サイズを実際のデスクトップのように見せる
        Object.defineProperty(window.screen, "width", {
          get: () => 1920,
        });
        Object.defineProperty(window.screen, "height", {
          get: () => 1080,
        });
        Object.defineProperty(window.screen, "availWidth", {
          get: () => 1920,
        });
        Object.defineProperty(window.screen, "availHeight", {
          get: () => 1080,
        });
        Object.defineProperty(window.screen, "colorDepth", {
          get: () => 24,
        });
        Object.defineProperty(window.screen, "pixelDepth", {
          get: () => 24,
        });

        // Webdriver関連の特性を隠す
        Object.defineProperty(navigator, "webdriver", {
          get: () => false,
        });

        // Hardware concurrency (CPUコア数)
        Object.defineProperty(navigator, "hardwareConcurrency", {
          get: () => 8,
        });

        // Chromeデバッグ用の変数を隠す
        // @ts-ignore
        window.chrome = {
          runtime: {},
          loadTimes: function () {},
          csi: function () {},
          app: {},
        };

        // Cloudflare対策 - permissions.queryの適切な型付け
        const originalQuery = navigator.permissions.query;
        // TypeScriptの型エラーを修正するため、戻り値の型を明示的に指定
        // @ts-ignore
        navigator.permissions.query = function (parameters: {
          name: string;
        }): Promise<PermissionStatus> {
          // CloudflareのBot検出をバイパスするために、特定の状態を返す
          return Promise.resolve({
            state: parameters.name === "notifications" ? "prompt" : "denied",
            onchange: null,
          } as PermissionStatus);
        };

        // ブラウザプラグインの偽装
        Object.defineProperty(navigator, "plugins", {
          get: () => {
            const plugins = [];
            for (let i = 0; i < 5; i++) {
              plugins.push({
                name: `Plugin ${i}`,
                description: `Mock plugin ${i}`,
                filename: `plugin${i}.dll`,
                length: 1,
                item: () => null,
                namedItem: () => null,
              });
            }
            return plugins;
          },
        });
      });

      console.log("Applied human-like browser behavior successfully");
    } catch (error) {
      console.error("Error applying human behavior:", error);
    }
  }

  /**
   * OSに基づいてローカルのChromeパスを検出する
   */
  private findLocalChromePath(): string | null {
    const platform = os.platform();
    let chromePath: string | null = null;

    try {
      if (platform === "darwin") {
        // macOS
        const paths = [
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
          "/Applications/Chromium.app/Contents/MacOS/Chromium",
        ];

        for (const path of paths) {
          if (fs.existsSync(path)) {
            chromePath = path;
            break;
          }
        }
      } else if (platform === "win32") {
        // Windows
        const paths = [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          `${os.homedir()}\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe`,
        ];

        for (const path of paths) {
          if (fs.existsSync(path)) {
            chromePath = path;
            break;
          }
        }
      } else if (platform === "linux") {
        // Linux
        const paths = [
          "/usr/bin/google-chrome",
          "/usr/bin/chromium-browser",
          "/usr/bin/chromium",
        ];

        for (const path of paths) {
          if (fs.existsSync(path)) {
            chromePath = path;
            break;
          }
        }
      }

      console.log(
        chromePath
          ? `[findLocalChromePath] Chromeパスを検出しました: ${chromePath}`
          : `[findLocalChromePath] Chromeパスの検出に失敗しました`
      );

      return chromePath;
    } catch (error) {
      console.error(`[findLocalChromePath] エラーが発生しました:`, error);
      return null;
    }
  }
}
