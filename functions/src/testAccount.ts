import * as admin from "firebase-admin";
import { TwitterAccountAllInfo } from "./types";

// Firebaseの初期化（すでに初期化されている場合はスキップ）
if (admin.apps.length === 0) {
  try {
    // 環境変数またはデフォルト設定で初期化
    admin.initializeApp();
    console.log("Firebase初期化成功");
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
    const account = await TwitterAccountAllInfo.init(email, admin);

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

// コマンドライン引数からメールアドレスを取得
const email = process.argv[2] || "raryuhe@rapt.be";

// テスト実行
testTwitterAccountAllInfo(email)
  .then(() => {
    console.log("\nテスト完了");
    process.exit(0);
  })
  .catch((error) => {
    console.error("エラーが発生しました:", error);
    process.exit(1);
  });
