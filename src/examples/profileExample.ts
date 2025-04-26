import { TwitterAccount } from "../models/TwitterAccount";
import * as dotenv from "dotenv";
import * as path from "path";
import * as os from "os";

// .envファイルから環境変数を読み込む
dotenv.config();

/**
 * TwitterAccountクラスを使用してChrome Profileを管理する例
 */
export async function profileExample(): Promise<void> {
  try {
    console.log("===== Chrome Profile Management Example =====");

    // 環境変数から認証情報を取得
    const email = process.env.TWITTER_USERNAME;
    const password = process.env.TWITTER_PASSWORD;

    if (!email || !password) {
      throw new Error(
        "環境変数 TWITTER_USERNAME と TWITTER_PASSWORD を設定してください"
      );
    }

    console.log(`アカウント ${email} を使用します`);

    // 既存のアカウントを初期化
    let account = await TwitterAccount.init(email);

    // アカウントが存在しない場合は新規作成
    if (!account) {
      console.log(`アカウント ${email} が見つかりません。新規作成します。`);
      account = await TwitterAccount.create({
        email,
        password,
        name: email.split("@")[0],
      });

      if (!account) {
        throw new Error(`アカウント ${email} の作成に失敗しました`);
      }

      console.log(`アカウント ${email} を作成しました`);
    }

    // ローカルのChrome Profileパスを設定（実際の環境に合わせて変更してください）
    // 例: macOSの場合、通常は次のようなパスになります
    const localProfilePath = path.join(
      os.homedir(),
      "Library/Application Support/Google/Chrome/Default"
    );

    // Chrome Profileを保存
    console.log(`Chrome Profileを保存します: ${localProfilePath}`);
    const saved = await account.saveProfile(localProfilePath);

    if (saved) {
      console.log("Chrome Profileの保存に成功しました");

      // プロファイルのダウンロード先ディレクトリ
      const downloadDir = path.join(
        os.tmpdir(),
        `chrome-profile-${account.email.split("@")[0]}`
      );

      // プロファイルをダウンロードして解凍
      console.log(`Chrome Profileをダウンロードして解凍します: ${downloadDir}`);
      const profilePath = await account.downloadProfile(downloadDir);

      if (profilePath) {
        console.log(
          `Chrome Profileのダウンロードに成功しました: ${profilePath}`
        );
        console.log(
          "このパスをPuppeteerやPlaywrightの起動オプションとして使用できます"
        );
        console.log(
          "例: const browser = await puppeteer.launch({ userDataDir: profilePath });"
        );
      } else {
        console.log("Chrome Profileのダウンロードに失敗しました");
      }
    } else {
      console.log("Chrome Profileの保存に失敗しました");
    }

    // 全アカウントを取得して表示
    const allAccounts = await TwitterAccount.getAllAccounts();
    console.log(`全アカウント数: ${allAccounts.length}`);

    for (const acc of allAccounts) {
      console.log(
        `- ${acc.email} (プロファイル: ${acc.profilePath ? "あり" : "なし"})`
      );
    }

    console.log("===== End of Example =====");
  } catch (error) {
    console.error("Error in profile example:", error);
  }
}

// スクリプトが直接実行された場合は例を実行
if (require.main === module) {
  profileExample().catch(console.error);
}
