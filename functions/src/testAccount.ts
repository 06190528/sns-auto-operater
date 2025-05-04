import * as admin from "firebase-admin";
import * as path from "path";
import * as fs from "fs";
import { TwitterAccountAllInfo } from "./types";
import { RecommendedNewActressesAccount } from "../accounts/raryuhe@rapt.be";

// サービスアカウントのJSONファイルのパス（ローカル開発環境用）
const serviceAccountPath = path.resolve(
  __dirname,
  "../../config/keys/sns-auto-operater-firebase-adminsdk-fbsvc-834a26132a.json"
);

console.log("serviceAccountPath", serviceAccountPath);

// Firebaseの初期化（すでに初期化されている場合はスキップ）
if (admin.apps.length === 0) {
  try {
    // サービスアカウントファイルが存在する場合はそれを使用
    if (fs.existsSync(serviceAccountPath)) {
      const serviceAccount = require(serviceAccountPath);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      console.log("admin", admin);
      console.log("Firebase初期化成功 (ローカルサービスアカウント使用)");
    } else {
      // 環境変数またはデフォルト設定で初期化
      admin.initializeApp();
      console.log("Firebase初期化成功 (デフォルト認証情報使用)");
    }
  } catch (error) {
    console.error("Firebase初期化中にエラーが発生しました:", error);
    process.exit(1);
  }
}

/**
 * TwitterAccountAllInfoをテストする関数
 * @param email テストするアカウントのメールアドレス
 */
async function testTwitterAccountAllInfo(email: string) {
  console.log(`アカウント ${email} の情報を取得します...`);

  try {
    // TwitterAccountAllInfoのインスタンスを初期化（adminインスタンスを渡す）
    const account = await TwitterAccountAllInfo.init(email);

    if (!account) {
      console.log(`アカウント ${email} は見つかりませんでした。`);
      return;
    }

    // 結果の出力 (整形して表示)
    console.log("\n=== アカウント情報 ===");
    console.log(
      JSON.stringify(
        {
          safeId: account.safeId,
          accountInfo: {
            email: account.accountInfo?.email,
            name: account.accountInfo?.name,
            // パスワードは安全のため一部マスク
            password: account.accountInfo?.password
              ? `${account.accountInfo.password.substring(0, 2)}****`
              : null,
            createdAt: account.accountInfo?.createdAt
              ? account.accountInfo.createdAt.toDate().toISOString()
              : null,
            updatedAt: account.accountInfo?.updatedAt
              ? account.accountInfo.updatedAt.toDate().toISOString()
              : null,
          },
          twitterApi: {
            hasApiKey: !!account.twitterApi?.x_api_key,
            hasClientId: !!account.twitterApi?.x_client_id,
            apiKey: account.twitterApi?.x_api_key
              ? `${account.twitterApi.x_api_key.substring(0, 5)}****`
              : null,
            clientId: account.twitterApi?.x_client_id
              ? `${account.twitterApi.x_client_id.substring(0, 5)}****`
              : null,
            hasAccessToken: !!account.twitterApi?.access_token,
          },
        },
        null,
        2
      )
    );

    console.log("\n=== 詳細情報 ===");
    // インスタンスの全情報 (センシティブ情報はマスク)
    const sanitizedAccount = {
      ...account,
      accountInfo: account.accountInfo
        ? {
            ...account.accountInfo,
            password: account.accountInfo.password
              ? `${account.accountInfo.password.substring(0, 2)}****`
              : null,
          }
        : null,
      twitterApi: account.twitterApi
        ? {
            ...account.twitterApi,
            x_api_key: account.twitterApi.x_api_key
              ? `${account.twitterApi.x_api_key.substring(0, 5)}****`
              : null,
            x_api_key_secret: account.twitterApi.x_api_key_secret
              ? `${account.twitterApi.x_api_key_secret.substring(0, 5)}****`
              : null,
            x_client_id: account.twitterApi.x_client_id
              ? `${account.twitterApi.x_client_id.substring(0, 5)}****`
              : null,
            x_client_secret: account.twitterApi.x_client_secret
              ? `${account.twitterApi.x_client_secret.substring(0, 5)}****`
              : null,
            access_token: account.twitterApi.access_token
              ? `${account.twitterApi.access_token.substring(0, 5)}****`
              : null,
            access_token_secret: account.twitterApi.access_token_secret
              ? `${account.twitterApi.access_token_secret.substring(0, 5)}****`
              : null,
          }
        : null,
    };

    console.log(JSON.stringify(sanitizedAccount, null, 2));
  } catch (error) {
    console.error("エラーが発生しました:", error);
  }
}

/**
 * RecommendedNewActressesAccountのpost関数をテストする関数
 */
async function testRecommendedNewActressesPost() {
  console.log("\n=== RecommendedNewActressesAccount post関数テスト ===");

  try {
    // RecommendedNewActressesAccountのインスタンスを生成
    const account = new RecommendedNewActressesAccount();

    console.log("アカウントインスタンスを生成しました");

    // post関数を実行（引数なし - 内部で新人女優情報を取得して処理）
    console.log("post関数を実行します...");
    const result = await account.post();
    console.log(`投稿結果: ${result ? "成功" : "失敗"}`);
  } catch (error) {
    console.error("post関数テスト中にエラーが発生しました:", error);
  }
}

// コマンドライン引数からメールアドレスを取得
const email = process.argv[2] || "raryuhe@rapt.be";

// テスト実行
(async () => {
  try {
    // アカウント情報のテスト
    await testTwitterAccountAllInfo(email);

    // 特定のアカウントのpost関数をテスト
    if (email === "raryuhe@rapt.be") {
      await testRecommendedNewActressesPost();
    }

    console.log("\nテスト完了");
    process.exit(0);
  } catch (error) {
    console.error("テスト実行中にエラーが発生しました:", error);
    process.exit(1);
  }
})();
