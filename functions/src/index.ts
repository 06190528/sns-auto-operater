/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import { onRequest, onCall } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import * as admin from "firebase-admin";
import {
  AccountInfo,
  ApiResponse,
  TwitterApi,
  TwitterAccountAllInfo,
} from "./types";
import { createSafeId } from "./utils/helpers";
import { postCommonByEmail, postOnScheduleOrigin } from "./common";
import { getFirestore, getAdmin } from "./utils/firebase";

// Firebase Adminを初期化
admin.initializeApp();

/**
 * アカウント一覧を取得するエンドポイント
 */
export const fetchAllAccounts = onRequest({ cors: true }, async (req, res) => {
  try {
    // リクエストメソッドの確認
    if (req.method !== "GET") {
      res.status(405).json({
        success: false,
        message:
          "メソッドが許可されていません。GETリクエストを使用してください。",
      } as ApiResponse);
      return;
    }

    logger.info("アカウント一覧を取得します", { structuredData: true });

    // クエリパラメータから取得件数を取得（デフォルト値: 100）
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;

    // email_accountsコレクションからアカウント情報を取得
    const db = getFirestore();
    const querySnapshot = await db
      .collection("email_accounts")
      .limit(limit)
      .get();

    if (querySnapshot.empty) {
      logger.info("アカウントが見つかりませんでした");
      res.status(200).json({
        success: true,
        message: "アカウントが見つかりませんでした",
        data: [],
      } as ApiResponse);
      return;
    }

    // 取得結果を配列に格納
    const accounts: AccountInfo[] = [];

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data && data.x) {
        // xフィールドからアカウント情報を取得
        const accountInfo: AccountInfo = {
          email: data.x.email || "",
          name: data.x.name || "",
          password: data.x.password || "",
          createdAt: data.createdAt || null,
          updatedAt: data.updatedAt || null,
        };
        accounts.push(accountInfo);
      }
    });

    logger.info(`${accounts.length}件のアカウントを取得しました`);

    // 成功レスポンスを返す
    res.status(200).json({
      success: true,
      message: `${accounts.length}件のアカウントを取得しました`,
      data: accounts,
    } as ApiResponse);
  } catch (error) {
    // エラーログの出力
    logger.error("アカウント情報取得中にエラーが発生しました", error);

    // エラーレスポンスを返す
    res.status(500).json({
      success: false,
      message: "アカウント情報の取得中にエラーが発生しました",
      error: error instanceof Error ? error.message : "不明なエラー",
    } as ApiResponse);
  }
});

/**
 * 特定のアカウントのTwitter API情報を取得するエンドポイント
 */
export const getTwitterSecrets = onRequest({ cors: true }, async (req, res) => {
  try {
    // リクエストメソッドの確認
    if (req.method !== "GET") {
      res.status(405).json({
        success: false,
        message:
          "メソッドが許可されていません。GETリクエストを使用してください。",
      } as ApiResponse);
      return;
    }

    // emailパラメータの確認
    const email = req.query.email as string;
    if (!email) {
      res.status(400).json({
        success: false,
        message: "メールアドレスが指定されていません。",
      } as ApiResponse);
      return;
    }

    logger.info(`アカウント ${email} のTwitter API情報を取得します`, {
      structuredData: true,
    });

    // メールアドレスからsafeIdを生成
    const safeId = createSafeId(email);

    // secretsコレクションからデータを取得
    const db = getFirestore();
    const docSnapshot = await db.collection("secrets").doc(safeId).get();

    if (!docSnapshot.exists) {
      logger.info(
        `アカウント ${email} のシークレット情報が見つかりませんでした`
      );
      res.status(404).json({
        success: false,
        message: "シークレット情報が見つかりませんでした",
      } as ApiResponse);
      return;
    }

    const data = docSnapshot.data();
    if (!data || !data.x) {
      logger.info(
        `アカウント ${email} のTwitter API情報が見つかりませんでした`
      );
      res.status(404).json({
        success: false,
        message: "Twitter API情報が見つかりませんでした",
      } as ApiResponse);
      return;
    }

    // TwitterApi型にマッピング
    const twitterApi: TwitterApi = {
      x_client_id: data.x.x_client_id || "",
      x_client_secret: data.x.x_client_secret || "",
      x_api_key: data.x.x_api_key || "",
      x_api_key_secret: data.x.x_api_key_secret || "",
      access_token: data.x.access_token || undefined,
      access_token_secret: data.x.access_token_secret || undefined,
      expires_at: data.x.expires_at || null,
    };

    logger.info(`アカウント ${email} のTwitter API情報を取得しました`);

    // 成功レスポンスを返す
    res.status(200).json({
      success: true,
      message: "Twitter API情報を取得しました",
      data: twitterApi,
    } as ApiResponse);
  } catch (error) {
    // エラーログの出力
    logger.error("Twitter API情報取得中にエラーが発生しました", error);

    // エラーレスポンスを返す
    res.status(500).json({
      success: false,
      message: "Twitter API情報の取得中にエラーが発生しました",
      error: error instanceof Error ? error.message : "不明なエラー",
    } as ApiResponse);
  }
});

/**
 * 特定のアカウントの全情報を取得するエンドポイント
 * TwitterAccountAllInfoクラスを使用
 */
export const getAccountInfo = onRequest({ cors: true }, async (req, res) => {
  try {
    // リクエストメソッドの確認
    if (req.method !== "GET") {
      res.status(405).json({
        success: false,
        message:
          "メソッドが許可されていません。GETリクエストを使用してください。",
      } as ApiResponse);
      return;
    }

    // emailパラメータの確認
    const email = req.query.email as string;
    if (!email) {
      res.status(400).json({
        success: false,
        message: "メールアドレスが指定されていません。",
      } as ApiResponse);
      return;
    }

    logger.info(`アカウント ${email} の情報を取得します`, {
      structuredData: true,
    });

    // TwitterAccountAllInfoクラスのinitメソッドを使用してアカウント情報を取得
    const account = await TwitterAccountAllInfo.init(email);

    if (!account) {
      logger.info(`アカウント ${email} の情報が見つかりませんでした`);
      res.status(404).json({
        success: false,
        message: "アカウント情報が見つかりませんでした",
      } as ApiResponse);
      return;
    }

    // レスポンス用のデータ作成
    const responseData = {
      email: account.accountInfo?.email,
      name: account.accountInfo?.name,
      hasApiCredentials: !!account.twitterApi?.x_api_key,
      apiInfo: account.twitterApi
        ? {
            hasApiKey: !!account.twitterApi.x_api_key,
            hasClientId: !!account.twitterApi.x_client_id,
            hasAccessToken: !!account.twitterApi.access_token,
          }
        : null,
    };

    logger.info(`アカウント ${email} の情報を取得しました`);

    // 成功レスポンスを返す
    res.status(200).json({
      success: true,
      message: "アカウント情報を取得しました",
      data: responseData,
    } as ApiResponse);
  } catch (error) {
    // エラーログの出力
    logger.error("アカウント情報取得中にエラーが発生しました", error);

    // エラーレスポンスを返す
    res.status(500).json({
      success: false,
      message: "アカウント情報の取得中にエラーが発生しました",
      error: error instanceof Error ? error.message : "不明なエラー",
    } as ApiResponse);
  }
});

/**
 * テスト用：特定のアカウントの全情報を取得して詳細に出力するエンドポイント
 */
export const testAccount = onRequest({ cors: true }, async (req, res) => {
  try {
    // リクエストメソッドの確認
    if (req.method !== "GET") {
      res.status(405).json({
        success: false,
        message:
          "メソッドが許可されていません。GETリクエストを使用してください。",
      } as ApiResponse);
      return;
    }

    // emailパラメータの確認
    const email = req.query.email as string;
    if (!email) {
      res.status(400).json({
        success: false,
        message: "メールアドレスが指定されていません。",
      } as ApiResponse);
      return;
    }

    logger.info(`[テスト] アカウント ${email} の詳細情報を取得します`, {
      structuredData: true,
    });

    // TwitterAccountAllInfoのインスタンスを初期化
    const account = await TwitterAccountAllInfo.init(email);

    if (!account) {
      logger.info(`アカウント ${email} の情報が見つかりませんでした`);
      res.status(404).json({
        success: false,
        message: "アカウント情報が見つかりませんでした",
      } as ApiResponse);
      return;
    }

    // アカウント情報の整形（センシティブ情報はマスク）
    const accountInfo = account.accountInfo
      ? {
          email: account.accountInfo.email,
          name: account.accountInfo.name,
          password: account.accountInfo.password
            ? `${account.accountInfo.password.substring(0, 2)}****`
            : null,
          createdAt: account.accountInfo.createdAt
            ? account.accountInfo.createdAt.toDate().toISOString()
            : null,
          updatedAt: account.accountInfo.updatedAt
            ? account.accountInfo.updatedAt.toDate().toISOString()
            : null,
        }
      : null;

    // API情報の整形（センシティブ情報はマスク）
    const twitterApiInfo = account.twitterApi
      ? {
          x_client_id: account.twitterApi.x_client_id
            ? `${account.twitterApi.x_client_id.substring(0, 5)}****`
            : null,
          x_client_secret: account.twitterApi.x_client_secret
            ? `${account.twitterApi.x_client_secret.substring(0, 5)}****`
            : null,
          x_api_key: account.twitterApi.x_api_key
            ? `${account.twitterApi.x_api_key.substring(0, 5)}****`
            : null,
          x_api_key_secret: account.twitterApi.x_api_key_secret
            ? `${account.twitterApi.x_api_key_secret.substring(0, 5)}****`
            : null,
          access_token: account.twitterApi.access_token
            ? `${account.twitterApi.access_token.substring(0, 5)}****`
            : null,
          access_token_secret: account.twitterApi.access_token_secret
            ? `${account.twitterApi.access_token_secret.substring(0, 5)}****`
            : null,
          expires_at: account.twitterApi.expires_at,
        }
      : null;

    // 詳細情報の作成
    const detailedInfo = {
      safeId: account.safeId,
      accountInfo,
      twitterApiInfo,
      apiCredentials: {
        hasApiKey: !!account.twitterApi?.x_api_key,
        hasClientId: !!account.twitterApi?.x_client_id,
        hasAccessToken: !!account.twitterApi?.access_token,
      },
    };

    logger.info(`アカウント ${email} の詳細情報を取得しました`);

    // 成功レスポンスを返す
    res.status(200).json({
      success: true,
      message: "アカウントの詳細情報を取得しました",
      data: detailedInfo,
    } as ApiResponse);
  } catch (error) {
    // エラーログの出力
    logger.error("アカウント詳細情報取得中にエラーが発生しました", error);

    // エラーレスポンスを返す
    res.status(500).json({
      success: false,
      message: "アカウント詳細情報の取得中にエラーが発生しました",
      error: error instanceof Error ? error.message : "不明なエラー",
    } as ApiResponse);
  }
});

/**
 * 特定のメールアドレスのアカウントでpost処理を実行するエンドポイント
 */
export const postByEmail = onRequest({ cors: true }, async (req, res) => {
  try {
    // リクエストメソッドの確認
    if (req.method !== "POST") {
      res.status(405).json({
        success: false,
        message:
          "メソッドが許可されていません。POSTリクエストを使用してください。",
      } as ApiResponse);
      return;
    }

    // emailパラメータの確認（リクエストボディから取得）
    const email = req.body?.email;
    if (!email) {
      res.status(400).json({
        success: false,
        message: "メールアドレスが指定されていません。",
      } as ApiResponse);
      return;
    }

    logger.info(`アカウント ${email} のpost処理を開始します`, {
      structuredData: true,
    });

    // postCommonByEmail関数を呼び出し
    const result = await postCommonByEmail(email);

    if (result) {
      logger.info(`アカウント ${email} のpost処理が完了しました`);
      res.status(200).json({
        success: true,
        message: "post処理が正常に完了しました",
      } as ApiResponse);
    } else {
      logger.warn(`アカウント ${email} のpost処理が失敗しました`);
      res.status(400).json({
        success: false,
        message: "post処理が失敗しました",
      } as ApiResponse);
    }
  } catch (error) {
    // エラーログの出力
    logger.error("post処理中にエラーが発生しました", error);

    // エラーレスポンスを返す
    res.status(500).json({
      success: false,
      message: "post処理中にエラーが発生しました",
      error: error instanceof Error ? error.message : "不明なエラー",
    } as ApiResponse);
  }
});

/**
 * スケジュールに基づいて投稿処理を実行するエンドポイント
 */
export const postOnSchedule = onRequest({ cors: true }, async (req, res) => {
  try {
    // リクエストメソッドの確認
    if (req.method !== "GET" && req.method !== "POST") {
      res.status(405).json({
        success: false,
        message:
          "メソッドが許可されていません。GET/POSTリクエストを使用してください。",
      } as ApiResponse);
      return;
    }

    logger.info("スケジュールに基づく投稿処理を開始します", {
      structuredData: true,
    });

    // postOnScheduleOrigin関数を呼び出し
    const result = await postOnScheduleOrigin();

    if (result) {
      logger.info("スケジュールに基づく投稿処理が完了しました");
      res.status(200).json({
        success: true,
        message: "スケジュールに基づく投稿処理が正常に完了しました",
      } as ApiResponse);
    } else {
      logger.info(
        "スケジュールに基づく投稿処理は実行されませんでした（対象なし）"
      );
      res.status(200).json({
        success: true,
        message:
          "スケジュールに基づく投稿処理は実行されませんでした（対象なし）",
      } as ApiResponse);
    }
  } catch (error) {
    // エラーログの出力
    logger.error("スケジュールに基づく投稿処理中にエラーが発生しました", error);

    // エラーレスポンスを返す
    res.status(500).json({
      success: false,
      message: "スケジュールに基づく投稿処理中にエラーが発生しました",
      error: error instanceof Error ? error.message : "不明なエラー",
    } as ApiResponse);
  }
});

/**
 * 新規TwitterアカウントをFirestoreに保存するonCall関数
 */
export const createTwitterAccount = onCall(async (request) => {
  const { email, password, name } = request.data;

  if (!email || !password || !name) {
    return { success: false, message: "email, password, nameは必須です" };
  }

  const now = admin.firestore.Timestamp.now();
  const accountId = createSafeId(email);

  try {
    await admin
      .firestore()
      .collection("email_accounts")
      .doc(accountId)
      .set({
        x: {
          email,
          password,
          name,
          createdAt: now,
          updatedAt: now,
        },
      });

    return { success: true, message: "アカウントを作成しました" };
  } catch (error) {
    return {
      success: false,
      message: "保存中にエラー",
      error: error instanceof Error ? error.message : error,
    };
  }
});
