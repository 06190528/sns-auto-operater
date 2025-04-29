import { execSync } from "child_process";
import * as path from "path";
import * as dotenv from "dotenv";
import { TwitterAccount } from "../src/models/TwitterAccount";
import { fetchAllAccounts } from "./userAccount";
import { TwitterAutoOperator } from "./autoFollowUnfollow";
// 環境変数をロード
dotenv.config();

/**
 * メイン処理
 */
async function main(): Promise<void> {
  try {
    console.log("アカウント情報を取得します...");

    // email_accountsからすべてのアカウント情報を取得
    const accounts = await fetchAllAccounts();

    console.log(`${accounts.length}件のアカウントを取得しました`);

    // 各アカウントをinitで初期化
    console.log("各アカウントを初期化します...");
    const initializedAccounts = [];

    for (const account of accounts) {
      if (account.email !== "akabe48koukei@gmail.com") {
        continue;
      }
      const initializedAccount = await TwitterAccount.init(account);
      if (initializedAccount) {
        initializedAccounts.push(initializedAccount);
        console.log(`アカウント ${account} を初期化しました`);
      } else {
        console.error(`アカウント ${account.email} の初期化に失敗しました`);
      }
    }

    console.log(
      `${initializedAccounts.length}/${accounts.length}件のアカウントを初期化しました`
    );

    for (const account of initializedAccounts) {
      const operator = new TwitterAutoOperator(account);
      await operator.initialize();
    }
  } catch (error) {
    console.error("エラーが発生しました:", error);
  }
}

// スクリプトの実行
if (require.main === module) {
  main().catch((error) => {
    console.error("処理中にエラーが発生しました:", error);
    process.exit(1);
  });
}

export { TwitterAccount };
