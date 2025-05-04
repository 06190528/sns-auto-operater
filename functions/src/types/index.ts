import * as admin from "firebase-admin";
import { createSafeId } from "../utils/helpers";

/**
 * Twitter API クレデンシャル情報インターフェース
 * X（旧Twitter）のAPI接続に必要な認証情報を格納
 */
export interface TwitterApi {
  /**
   * Xのクライアントアプリケーション識別子
   * OAuth認証に使用
   */
  x_client_id: string;

  /**
   * Xのクライアントシークレット
   * OAuth認証に使用
   */
  x_client_secret: string;

  /**
   * XのAPIキー
   * APIリクエスト時の認証に使用
   */
  x_api_key: string;

  /**
   * XのAPIキーシークレット
   * APIリクエスト時の認証に使用
   */
  x_api_key_secret: string;

  /**
   * アクセストークン（オプション）
   * 既に取得済みの場合に設定
   */
  access_token: string;

  /**
   * アクセストークンシークレット（オプション）
   * 既に取得済みの場合に設定
   */
  access_token_secret: string;

  /**
   * アクセストークンの有効期限（オプション）
   */
  expires_at?: Date | null;
}

/**
 * ツイート投稿結果インターフェース
 * ツイート投稿処理の結果情報を格納
 */
export interface TweetResult {
  /**
   * 投稿が成功したかどうか
   */
  success: boolean;

  /**
   * 投稿されたツイートのID
   * 成功時にはツイートIDが入り、失敗時は空文字列
   */
  tweetId: string;
}

/**
 * アカウント情報の基本インターフェース
 */
export interface AccountInfo {
  /**
   * アカウントのメールアドレス
   */
  email: string;

  /**
   * アカウントの名前
   */
  name: string;

  /**
   * アカウントのパスワード
   */
  password: string;

  /**
   * アカウント作成日時
   */
  createdAt?: admin.firestore.Timestamp | null;

  /**
   * アカウント更新日時
   */
  updatedAt?: admin.firestore.Timestamp | null;
}

/**
 * TwitterAccountAllInfo クラス
 * TwitterApiとAccountInfoの情報を一つのインスタンスで管理する
 */
export class TwitterAccountAllInfo {
  /**
   * アカウント基本情報
   */
  accountInfo: AccountInfo | null;

  /**
   * Twitter API情報
   */
  twitterApi: TwitterApi | null;

  /**
   * 一意のID（メールアドレスから生成）
   */
  safeId: string;

  /**
   * コンストラクタ
   * @param accountInfo アカウント基本情報（オプション）
   * @param twitterApi Twitter API情報（オプション）
   * @param safeId 安全なID（オプション）
   */
  constructor(
    accountInfo: AccountInfo | null = null,
    twitterApi: TwitterApi | null = null,
    safeId: string = ""
  ) {
    this.accountInfo = accountInfo;
    this.twitterApi = twitterApi;
    this.safeId = safeId;
  }

  /**
   * インスタンスを初期化する
   * メールアドレスからアカウント情報と関連するTwitter API情報を取得する
   * @param email メールアドレス
   * @returns 初期化されたTwitterAccountAllInfoインスタンス、または取得失敗時はnull
   */
  static async init(email: string): Promise<TwitterAccountAllInfo | null> {
    if (!email) return null;

    const safeId = createSafeId(email);
    const instance = new TwitterAccountAllInfo(null, null, safeId);

    try {
      // アカウント情報の取得
      const accountDoc = await admin
        .firestore()
        .collection("email_accounts")
        .doc(safeId)
        .get();

      // シークレット情報の取得
      const secretDoc = await admin
        .firestore()
        .collection("secrets")
        .doc(safeId)
        .get();

      // 両方のデータが存在しない場合はnullを返す
      if (!accountDoc.exists && !secretDoc.exists) {
        return null;
      }

      const accountData = accountDoc.exists ? accountDoc.data() : null;
      const secretData = secretDoc.exists ? secretDoc.data() : null;

      if (accountData && accountData.x) {
        instance.accountInfo = {
          email: accountData.x.email || "",
          name: accountData.x.name || "",
          password: accountData.x.password || "",
          createdAt: accountData.createdAt || null,
          updatedAt: accountData.updatedAt || null,
        };
      }

      if (secretData && secretData.x) {
        instance.twitterApi = {
          x_client_id: secretData.x.x_client_id || "",
          x_client_secret: secretData.x.x_client_secret || "",
          x_api_key: secretData.x.x_api_key || "",
          x_api_key_secret: secretData.x.x_api_key_secret || "",
          access_token: secretData.x.access_token || undefined,
          access_token_secret: secretData.x.access_token_secret || undefined,
          expires_at: secretData.x.expires_at || null,
        };
      }

      return instance;
    } catch (error) {
      console.error(`Error fetching account data for ${email}:`, error);
      return null;
    }
  }
}

/**
 * API呼び出しの応答インターフェース
 */
export interface ApiResponse {
  /**
   * 成功したかどうか
   */
  success: boolean;

  /**
   * メッセージ
   */
  message: string;

  /**
   * データ（成功時）
   */
  data?: any;

  /**
   * エラー情報（失敗時）
   */
  error?: any;
}
