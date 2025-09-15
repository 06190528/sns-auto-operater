// import * as admin from "firebase-admin";
// import { TwitterAccountAllInfo } from "./types";
// // import { RecommendedNewActressesAccount } from "../accounts/raryuhe@rapt.be";
// import { saveGeminiSecret } from "./saveSecrets";
// import { generateWithGemini } from "./utils/gemini";
// import { initializeFirebaseAdmin } from "./utils/firebase";
// import { postOnScheduleOrigin } from "./common";

// // Firebaseの初期化
// initializeFirebaseAdmin();

// /**
//  * TwitterAccountAllInfoをテストする関数
//  * @param email テストするアカウントのメールアドレス
//  */
// async function testTwitterAccountAllInfo(email: string) {
//   console.log(`アカウント ${email} の情報を取得します...`);

//   try {
//     // TwitterAccountAllInfoのインスタンスを初期化
//     const account = await TwitterAccountAllInfo.init(email);

//     if (!account) {
//       console.log(`アカウント ${email} は見つかりませんでした。`);
//       return;
//     }

//     // 結果の出力 (整形して表示)
//     console.log("\n=== アカウント情報 ===");
//     console.log(
//       JSON.stringify(
//         {
//           safeId: account.safeId,
//           accountInfo: {
//             email: account.accountAllInfo?.email,
//             name: account.accountAllInfo?.name,
//             // パスワードは安全のため一部マスク
//             password: account.accountAllInfo?.password
//               ? `${account.accountAllInfo.password.substring(0, 2)}****`
//               : null,
//             createdAt: account.accountAllInfo?.createdAt
//               ? account.accountAllInfo.createdAt.toDate().toISOString()
//               : null,
//             updatedAt: account.accountAllInfo?.updatedAt
//               ? account.accountAllInfo.updatedAt.toDate().toISOString()
//               : null,
//           },
//           twitterApi: {
//             hasApiKey: !!account.twitterApi?.x_api_key,
//             hasClientId: !!account.twitterApi?.x_client_id,
//             apiKey: account.twitterApi?.x_api_key
//               ? `${account.twitterApi.x_api_key.substring(0, 5)}****`
//               : null,
//             clientId: account.twitterApi?.x_client_id
//               ? `${account.twitterApi.x_client_id.substring(0, 5)}****`
//               : null,
//             hasAccessToken: !!account.twitterApi?.access_token,
//           },
//         },
//         null,
//         2
//       )
//     );

//     console.log("\n=== 詳細情報 ===");
//     // インスタンスの全情報 (センシティブ情報はマスク)
//     const sanitizedAccount = {
//       ...account,
//       accountInfo: account.accountAllInfo
//         ? {
//             ...account.accountAllInfo,
//             password: account.accountAllInfo.password
//               ? `${account.accountAllInfo.password.substring(0, 2)}****`
//               : null,
//           }
//         : null,
//       twitterApi: account.twitterApi
//         ? {
//             ...account.twitterApi,
//             x_api_key: account.twitterApi.x_api_key
//               ? `${account.twitterApi.x_api_key.substring(0, 5)}****`
//               : null,
//             x_api_key_secret: account.twitterApi.x_api_key_secret
//               ? `${account.twitterApi.x_api_key_secret.substring(0, 5)}****`
//               : null,
//             x_client_id: account.twitterApi.x_client_id
//               ? `${account.twitterApi.x_client_id.substring(0, 5)}****`
//               : null,
//             x_client_secret: account.twitterApi.x_client_secret
//               ? `${account.twitterApi.x_client_secret.substring(0, 5)}****`
//               : null,
//             access_token: account.twitterApi.access_token
//               ? `${account.twitterApi.access_token.substring(0, 5)}****`
//               : null,
//             access_token_secret: account.twitterApi.access_token_secret
//               ? `${account.twitterApi.access_token_secret.substring(0, 5)}****`
//               : null,
//           }
//         : null,
//     };

//     console.log(JSON.stringify(sanitizedAccount, null, 2));
//   } catch (error) {
//     console.error("エラーが発生しました:", error);
//   }
// }

// /**
//  * RecommendedNewActressesAccountのpost関数をテストする関数
//  */
// async function test() {
//   console.log("\n=== RecommendedNewActressesAccount post関数テスト ===");

//   try {
//     // RecommendedNewActressesAccountのインスタンスを生成
//     const account = new RecommendedNewActressesAccount();
//     await account.initialize();

//     console.log("アカウントインスタンスを生成しました");

//     // post関数を実行（引数なし - 内部で新人女優情報を取得して処理）
//     console.log("post関数を実行します...");
//     // const result = await account.fetchActressInfo("南沢海香");
//     // const result = await account.post();
//     const result = await postOnScheduleOrigin();
//     console.log(result);
//     console.log(`投稿結果: ${result ? "成功" : "失敗"}`);
//   } catch (error) {
//     console.error("post関数テスト中にエラーが発生しました:", error);
//   }
// }

// // コマンドライン引数からメールアドレスを取得
// const email = process.argv[2] || "raryuhe@rapt.be";

// // テスト実行
// (async () => {
//   try {
//     await test();
//   } catch (error) {
//     console.error("テスト実行中にエラーが発生しました:", error);
//   }
// })();
