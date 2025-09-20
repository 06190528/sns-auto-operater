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

/** DMMアフィリエイト情報インターフェース
 * DMMアフィリエイトAPIの認証情報を格納
 */
export interface DmmAffiliateInfo {
  affiliate_id: string;
  api_id: string;
}

/** 楽天アフィリエイト情報インターフェース
 * 楽天アフィリエイトAPIの認証情報を格納
 */
export interface RakutenAffiliateInfo {
  affiliate_id: string;
  application_id: string;
  application_secret: string;
}

export interface GeminiApiInfo {
  api_key: string;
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
export interface EmailAccountInfo {
  /**
   * xアカウントの一般情報
   */
  xAccountGeneralInfo?: TwitterAccountGeneralInfo | null;

  /**
   * アカウント作成日時
   */
  createdAt?: admin.firestore.Timestamp | null;

  /**
   * アカウント更新日時
   */
  updatedAt?: admin.firestore.Timestamp | null;
}

export interface TwitterAccountGeneralInfo {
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

export interface onSchedule {
  postScheduler: string[] | string | null;
}

export interface secretsInfo {
  gemini: GeminiApiInfo | null;
  dmm: DmmAffiliateInfo | null;
  rakuten: RakutenAffiliateInfo | null;
  twitter: TwitterApi | null;
}
/**
 * アカウントに紐づく全ての情報を管理するインターフェース
 */
export interface EmailAccountAllInfoType {
  email: string;
  emailAccountInfo: EmailAccountInfo | null;
  onSchedule: onSchedule | null;
  secretInfo: secretsInfo | null;
}

/**
 * EmailAccountAllInfo クラス
 * Emailアカウントの情報を一つのインスタンスで管理する
 */
export class EmailAccountAllInfoModel {
  /**
   * アカウント基本情報
   */
  accountAllInfo: EmailAccountAllInfoType | null = null;

  /**
   * インスタンスを初期化する
   * メールアドレスからアカウント情報と関連するTwitter API情報を取得する
   * @param email メールアドレス
   * @returns 初期化されたTwitterAccountAllInfoインスタンス、または取得失敗時はnull
   */
  static async init(email: string): Promise<EmailAccountAllInfoModel | null> {
    if (!email) return null;

    const safeId = createSafeId(email);
    const instance = new EmailAccountAllInfoModel();
    try {
      // アカウント情報の取得
      const accountDoc = await admin
        .firestore()
        .collection("email_accounts")
        .doc(safeId)
        .get();

      // スケジュール情報の取得
      const onScheduleDoc = await admin
        .firestore()
        .collection("onSchedule")
        .doc(safeId)
        .get();

      // シークレット情報の取得
      const secretDoc = await admin
        .firestore()
        .collection("secrets")
        .doc(safeId)
        .get();

      // 全データが存在しない場合はnullを返す
      if (!accountDoc.exists && !secretDoc.exists && !onScheduleDoc.exists) {
        return null;
      }

      const accountData = accountDoc.exists ? accountDoc.data() : null;
      const secretData = secretDoc.exists ? secretDoc.data() : null;
      const onScheduleData = onScheduleDoc.exists ? onScheduleDoc.data() : null;

      console.log("accountData", accountData);
      console.log("secretData", secretData);
      console.log("onScheduleData", onScheduleData);

      if (!instance.accountAllInfo) {
        instance.accountAllInfo = {
          email: email,
          emailAccountInfo: null,
          onSchedule: null,
          secretInfo: null,
        };
      }

      instance.accountAllInfo.emailAccountInfo = {
        xAccountGeneralInfo: {
          email: accountData?.x.email || "",
          name: accountData?.x.name || "",
          password: accountData?.x.password || "",
          createdAt: accountData?.createdAt || null,
          updatedAt: accountData?.updatedAt || null,
        },
        createdAt: accountData?.createdAt || null,
        updatedAt: accountData?.updatedAt || null,
      };

      console.log(
        "instance.accountAllInfo.emailAccountInfo",
        instance.accountAllInfo.emailAccountInfo
      );

      instance.accountAllInfo.onSchedule = {
        postScheduler: onScheduleData?.postScheduler || null,
      };

      console.log(
        "instance.accountAllInfo.onSchedule",
        instance.accountAllInfo.onSchedule
      );

      instance.accountAllInfo.secretInfo = {
        gemini: secretData?.gemini
          ? {
              api_key: secretData?.gemini?.api_key || "",
            }
          : null,
        dmm: secretData?.dmm
          ? {
              affiliate_id: secretData?.dmm.affiliate_id || "",
              api_id: secretData?.dmm.api_id || "",
            }
          : null,
        rakuten: secretData?.rakuten
          ? {
              affiliate_id: secretData?.rakuten.affiliate_id || "",
              application_id: secretData?.rakuten.application_id || "",
              application_secret: secretData?.rakuten.application_secret || "",
            }
          : null,
        twitter: secretData?.x
          ? {
              x_client_id: secretData?.x?.x_client_id || "",
              x_client_secret: secretData?.x?.x_client_secret || "",
              x_api_key: secretData?.x?.x_api_key || "",
              x_api_key_secret: secretData?.x?.x_api_key_secret || "",
              access_token: secretData?.x?.access_token || "",
              access_token_secret: secretData?.x?.access_token_secret || "",
              expires_at: secretData?.x?.expires_at || null,
            }
          : null,
      };
      console.log(
        "instance.accountAllInfo.secretInfo",
        instance.accountAllInfo.secretInfo
      );

      return instance;
    } catch (error) {
      console.error(`Error fetching account data for ${email}:`, error);
      return null;
    }
  }

  /**
   * 現在のモデル状態を Firestore に保存する
   * @param emailOverride safeId を決定するためのメール（省略時はモデル内の email を使用）
   */
  async saveToFirestore(emailOverride?: string): Promise<void> {
    if (!this.accountAllInfo) {
      throw new Error("accountAllInfo is empty");
    }

    const email =
      emailOverride ||
      this.accountAllInfo.email ||
      (this as any).accountAllInfo?.email || // 既存コードで email を保持している場合のフォールバック
      null;

    if (!email) {
      throw new Error("email is required to save");
    }

    const safeId = createSafeId(email);
    const db = admin.firestore();
    const batch = db.batch();
    const now = admin.firestore.FieldValue.serverTimestamp();

    // email_accounts
    const emailAccountsRef = db.collection("email_accounts").doc(safeId);
    const x = this.accountAllInfo.emailAccountInfo?.xAccountGeneralInfo;
    const emailAccountsUpdate: Record<string, any> = {
      updatedAt: now,
    };
    if (x) {
      emailAccountsUpdate["x"] = {
        email: x.email || "",
        name: x.name || "",
        password: x.password || "",
        createdAt: x.createdAt || now,
        updatedAt: now,
      };
    }
    // createdAt は存在しないときのみ設定したいので、merge:true で上書き回避
    batch.set(
      emailAccountsRef,
      {
        ...emailAccountsUpdate,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    // onSchedule
    const onScheduleRef = db.collection("onSchedule").doc(safeId);
    const scheduler = this.accountAllInfo.onSchedule?.postScheduler ?? null;
    const onSchedulePayload: Record<string, any> = {
      postScheduler: scheduler,
    };
    // 便利のため email も保持（既存データに合わせる）
    onSchedulePayload["email"] = email;
    batch.set(onScheduleRef, onSchedulePayload, { merge: true });

    // secrets
    const secretsRef = db.collection("secrets").doc(safeId);
    const s = this.accountAllInfo.secretInfo;
    const twitter = s?.twitter;
    const expiresAt =
      twitter?.expires_at &&
      // Date | Timestamp | null を Date に統一
      (twitter.expires_at as any).toDate?.()
        ? (twitter.expires_at as any).toDate()
        : twitter?.expires_at || null;

    const secretsPayload: Record<string, any> = {
      gemini: s?.gemini
        ? { api_key: s.gemini.api_key || "" }
        : admin.firestore.FieldValue.delete(),
      dmm: s?.dmm
        ? {
            affiliate_id: s.dmm.affiliate_id || "",
            api_id: s.dmm.api_id || "",
          }
        : admin.firestore.FieldValue.delete(),
      rakuten: s?.rakuten
        ? {
            affiliate_id: s.rakuten.affiliate_id || "",
            application_id: s.rakuten.application_id || "",
            application_secret: s.rakuten.application_secret || "",
          }
        : admin.firestore.FieldValue.delete(),
      x: twitter
        ? {
            x_client_id: twitter.x_client_id || "",
            x_client_secret: twitter.x_client_secret || "",
            x_api_key: twitter.x_api_key || "",
            x_api_key_secret: twitter.x_api_key_secret || "",
            access_token: twitter.access_token || "",
            access_token_secret: twitter.access_token_secret || "",
            expires_at: expiresAt || null,
          }
        : admin.firestore.FieldValue.delete(),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: now,
    };
    batch.set(secretsRef, secretsPayload, { merge: true });

    await batch.commit();
  }

  /**
   * 直接データを渡して保存したい場合のユーティリティ
   */
  static async save(info: EmailAccountAllInfoType): Promise<void> {
    const model = new EmailAccountAllInfoModel();
    model.accountAllInfo = info;
    await model.saveToFirestore();
  }
}

/**
 * TwitterAccountAllInfo クラス
 * TwitterのApiとAccountの情報を一つのインスタンスで管理する
 */
export class TwitterAccountAllInfo {
  /**
   * アカウント基本情報
   */
  twitterAccountGeneralInfo: TwitterAccountGeneralInfo | null;
  twitterApi: TwitterApi | null;
  safeId: string;

  /**
   * コンストラクタ
   * @param TwitterAccountGeneralInfo アカウント基本情報（オプション）
   * @param twitterApi Twitter API情報（オプション）
   * @param safeId 安全なID（オプション）
   */
  constructor(emailAccountInfo: EmailAccountAllInfoType | null = null) {
    this.twitterAccountGeneralInfo =
      emailAccountInfo?.emailAccountInfo?.xAccountGeneralInfo || null;
    this.twitterApi = emailAccountInfo?.secretInfo?.twitter || null;
    this.safeId = createSafeId(emailAccountInfo?.email || "");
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
