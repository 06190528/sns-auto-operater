import { execSync } from "child_process";
import * as path from "path";
import * as dotenv from "dotenv";

// 環境変数をロード
dotenv.config();

/**
 * 指定されたスクリプトを実行する
 * @param scriptName スクリプト名（拡張子なし）
 */
async function runScript(scriptName: string): Promise<void> {
  try {
    console.log(`Running ${scriptName}...`);
    const scriptPath = path.join(__dirname, `${scriptName}.js`);
    const output = execSync(`node ${scriptPath}`, { encoding: "utf8" });
    console.log(output);
    return;
  } catch (error) {
    console.error(`Error running ${scriptName}:`, error);
    throw error;
  }
}

/**
 * メイン処理
 */
async function main(): Promise<void> {
  try {
    console.log("Starting Twitter bot operations...");

    // Cookieを保存（必要に応じて）
    if (process.env.SAVE_COOKIES === "true") {
      await runScript("saveCookies");
    }

    // ログインテスト
    await runScript("loginWithCookies");

    // その他の処理（必要に応じて）
    // 例: ユーザープロファイル取得
    if (
      process.env.TEST_USER_PROFILE === "true" &&
      process.env.TEST_TARGET_USERNAME
    ) {
      await runScript("userAccount");
    }

    console.log("All operations completed successfully");
  } catch (error) {
    console.error("Error in main process:", error);
  }
}

// スクリプトの実行
main().catch((error) => {
  console.error("Unhandled error in main process:", error);
  process.exit(1);
});
