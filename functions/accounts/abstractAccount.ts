import * as admin from "firebase-admin";
import * as functions from "firebase-functions";
import { createSafeId, formatDate } from "../src/utils/helpers";
import { TwitterAccountAllInfo, TweetResult } from "../src/types";
import axios from "axios";
import * as crypto from "crypto";
import * as querystring from "querystring";
import { TwitterApi } from "twitter-api-v2";
import {
  DmmAffiliateInfo,
  RakutenAffiliateInfo,
} from "./raryuhe@rapt.be/types";
/**
 * 抽象アカウントクラス
 * 全ての自動投稿アカウントの基底クラスとなる
 */
export abstract class AbstractAccount {
  /**
   * アカウント情報
   */
  protected accountInfo: TwitterAccountAllInfo | null = null;
  protected geminiApiKey: string | null = null;
  protected dmmAffiliateInfo?: DmmAffiliateInfo | null = null;
  protected rakutenAffiliateInfo?: RakutenAffiliateInfo | null = null;

  /**
   * アカウントのメールアドレス
   */
  protected email: string;

  /**
   * コンストラクタ
   * @param email アカウントのメールアドレス
   */
  constructor(email: string) {
    this.email = email;
  }

  /**
   * アカウント情報を初期化する
   * @returns 初期化が成功したかどうか
   */
  async initialize(): Promise<boolean> {
    try {
      this.accountInfo = await TwitterAccountAllInfo.init(this.email);
      await this.setGeminiApiKeyAndAffiliateInfos();

      return !!this.accountInfo;
    } catch (error) {
      console.error(
        `アカウント ${this.email} の初期化中にエラーが発生しました:`,
        error
      );
      return false;
    }
  }

  private async setGeminiApiKeyAndAffiliateInfos(): Promise<void> {
    const safeId = createSafeId(this.email);
    const docRef = admin.firestore().collection("secrets").doc(safeId);
    const doc = await docRef.get();

    if (!doc.exists) {
      console.log(`ドキュメントが存在しません: ${safeId}`);
      this.geminiApiKey = null;
      this.dmmAffiliateInfo = null;
      this.rakutenAffiliateInfo = null;
    }

    const data = doc.data();

    const geminiApiKey = data?.gemini?.api_key || null;
    const affiliate_id = data?.dmm?.affiliate_id || null;
    const api_id = data?.dmm?.api_id || null;
    const dmmAffiliateInfo = { affiliate_id, api_id };
    const rakutenAffiliateInfo = {
      affiliate_id: data?.rakuten?.affiliate_id || null,
      application_id: data?.rakuten?.application_id || null,
      application_secret: data?.rakuten?.application_secret || null,
    };

    this.geminiApiKey = geminiApiKey;
    this.dmmAffiliateInfo = dmmAffiliateInfo;
    this.rakutenAffiliateInfo = rakutenAffiliateInfo;
  }

  /**
   * 投稿可能な日付かどうかを調べる
   * @returns 投稿可能な回数 (0の場合は投稿不可)
   */
  async canPostNumber(): Promise<number> {
    try {
      //firestoreから投稿数を取得
      const safeId = createSafeId(this.email);

      //email_accounts/safeId/posts/ここから本日投稿したデータを取得(postedDateが本日のデータを取得)
      const today = new Date();
      const todayFormatted = formatDate(today, "/"); // スラッシュ区切りで統一

      // Firestoreから本日の投稿を取得
      const db = admin.firestore();
      const postsRef = db
        .collection("email_accounts")
        .doc(safeId)
        .collection("posts")
        .where("postedDate", "==", todayFormatted);

      const postsSnapshot = await postsRef.get();
      const todaysPostCount = postsSnapshot.size;

      // 1日の最大投稿数 (後で設定から取得するなど拡張可能)
      const maxPostsPerDay = 5;

      // 残りの投稿可能回数を返す
      return Math.max(0, maxPostsPerDay - todaysPostCount);
    } catch (error) {
      console.error("投稿可能回数の取得中にエラーが発生しました:", error);
      return 0; // エラーの場合は投稿不可
    }
  }

  /**
   * 投稿を行うための抽象メソッド
   * 継承先で実装する必要がある
   * @param content 投稿内容
   * @returns 投稿が成功したかどうか
   */
  abstract post(): Promise<boolean>;

  /**
   * アカウント情報を取得する
   * @returns アカウント情報
   */
  getAccountInfo(): TwitterAccountAllInfo | null {
    return this.accountInfo;
  }

  /**
   * 画像付きツイートを投稿する
   * @param content ツイート内容
   * @param imageUrls 画像のURL配列
   * @returns 投稿結果（成功したかどうかとツイートID）
   */
  async tweetWithImageUrls(
    content: string,
    imageUrls: string[]
  ): Promise<TweetResult> {
    if (!this.accountInfo?.twitterApi) {
      console.error("Twitterアカウント情報が初期化されていません");
      return { success: false, tweetId: "" };
    }

    try {
      const { x_api_key, x_api_key_secret, access_token, access_token_secret } =
        this.accountInfo.twitterApi;

      // TwitterApiクライアントの初期化
      const client = new TwitterApi({
        appKey: x_api_key,
        appSecret: x_api_key_secret,
        accessToken: access_token,
        accessSecret: access_token_secret,
      });

      // 有効な画像URLのみをフィルタリング
      const validImageUrls = imageUrls.filter(
        (url) => url && url.trim() !== ""
      );

      if (validImageUrls.length === 0) {
        // 画像なしのツイートを投稿
        const tweet = await client.v2.tweet(content);
        return { success: true, tweetId: tweet.data.id };
      }

      // 画像をアップロードしてメディアIDを取得
      const mediaIds = [];
      for (const imageUrl of validImageUrls) {
        try {
          // 画像をダウンロード
          const imageResponse = await axios.get(imageUrl, {
            responseType: "arraybuffer",
          });
          const imageBuffer = Buffer.from(imageResponse.data);

          // 画像をTwitterにアップロード
          const mediaId = await client.v1.uploadMedia(imageBuffer, {
            mimeType: "image/jpeg",
          });

          mediaIds.push(mediaId);
        } catch (error) {
          console.error(
            `画像のアップロード中にエラーが発生しました: ${imageUrl}`,
            error
          );
          // Continue with other images even if one fails
        }
      }

      // 画像付きツイートなのに画像がすべてアップロード失敗した場合は投稿せずに終了
      if (validImageUrls.length > 0 && mediaIds.length === 0) {
        console.error("すべての画像のアップロードに失敗しました");
        return { success: false, tweetId: "" };
      }

      // ツイートを投稿
      let tweet;
      if (mediaIds.length > 0) {
        // Twitter APIは最大4枚の画像までサポートしているため、制限する
        const limitedMediaIds = mediaIds.slice(0, 4);

        // 画像の数に応じて適切な型に変換
        let typedMediaIds:
          | [string]
          | [string, string]
          | [string, string, string]
          | [string, string, string, string];

        if (limitedMediaIds.length === 1) {
          typedMediaIds = [limitedMediaIds[0]];
        } else if (limitedMediaIds.length === 2) {
          typedMediaIds = [limitedMediaIds[0], limitedMediaIds[1]];
        } else if (limitedMediaIds.length === 3) {
          typedMediaIds = [
            limitedMediaIds[0],
            limitedMediaIds[1],
            limitedMediaIds[2],
          ];
        } else {
          typedMediaIds = [
            limitedMediaIds[0],
            limitedMediaIds[1],
            limitedMediaIds[2],
            limitedMediaIds[3],
          ];
        }

        tweet = await client.v2.tweet({
          text: content,
          media: { media_ids: typedMediaIds },
        });
      } else {
        tweet = await client.v2.tweet(content);
      }

      return { success: true, tweetId: tweet.data.id };
    } catch (error) {
      console.error("ツイート投稿中にエラーが発生しました:", error);
      return { success: false, tweetId: "" };
    }
  }

  /**
   * Firestoreに投稿データを保存する
   * @param postData 保存する投稿データ（継承先のクラスによって異なる型を使用）
   * @returns 保存が成功したかどうか
   */
  protected async savePostToFirestore<T extends Record<string, any>>(
    tweetId: string,
    postData: T
  ): Promise<boolean> {
    try {
      if (!this.email) {
        console.error("メールアドレスが設定されていません");
        return false;
      }

      const safeId = createSafeId(this.email);

      // 保存するデータに基本フィールドを追加
      const now = new Date();
      const todayFormatted = formatDate(now, "/");

      const dataToSave = {
        ...postData,
        tweetId: tweetId,
        postedDate: todayFormatted,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      // Firestoreに保存
      await admin
        .firestore()
        .collection("email_accounts")
        .doc(safeId)
        .collection("posts")
        .add(dataToSave);

      return true;
    } catch (error) {
      console.error(`投稿データの保存中にエラーが発生しました:`, error);
      return false;
    }
  }
}
