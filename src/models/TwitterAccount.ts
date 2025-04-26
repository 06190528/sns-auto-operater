import { db, admin } from "../../config/firebase";
import { TwitterAccount as ITwitterAccount, FollowUser } from "../../types";
import {
  createSafeIdFromEmail,
  getEmailFromSafeId,
  getProfilePath,
  getEmailFromProfilePath,
} from "../../utils";

/**
 * Twitterアカウントを管理するクラス
 */
export class TwitterAccount implements ITwitterAccount {
  email: string = "";
  password: string = "";
  name: string = "";
  profilePath?: string; // Chrome Profile のパス
  createdAt?: Date;
  updatedAt?: Date;
  followList?: FollowUser[]; // フォローリスト

  /**
   * コンストラクタ
   */
  constructor(data?: Partial<ITwitterAccount>) {
    if (data) {
      Object.assign(this, data);
    }
  }

  /**
   * アカウントをメールアドレスで初期化する
   * @param account TwitterAccountオブジェクト
   * @returns 初期化されたアカウントインスタンス（フォローリスト付き）
   */
  static async init(account: TwitterAccount): Promise<TwitterAccount | null> {
    try {
      console.log(
        `[TwitterAccount.init] アカウント ${account.email} を初期化します`
      );

      if (!account.email) {
        console.error("[TwitterAccount.init] メールアドレスがありません");
        return null;
      }

      // Firestoreでのドキュメントキーとして使用するID
      const accountId = createSafeIdFromEmail(account.email);

      // フォローリストを取得
      console.log(
        `[TwitterAccount.init] ${account.email} のフォローリストを取得します`
      );

      try {
        const followListRef = db
          .collection("email_accounts")
          .doc(accountId)
          .collection("follow-list");
        const followListSnapshot = await followListRef.get();

        if (followListSnapshot.empty) {
          console.log(
            `[TwitterAccount.init] ${account.email} のフォローリストは空です`
          );
          account.followList = [];
        } else {
          const followList: FollowUser[] = [];

          followListSnapshot.forEach((doc) => {
            // docのデータを取得
            const data = doc.data();

            // FollowUserオブジェクトを作成
            const followUser: FollowUser = {
              name: data.name || "",
              followDate: data.followDate
                ? data.followDate.toDate().toISOString()
                : new Date().toISOString(),
              didUnfollow: data.didUnfollow || false,
              unfollowDate: data.unfollowDate
                ? data.unfollowDate.toDate().toISOString()
                : undefined,
            };

            followList.push(followUser);
          });

          console.log(
            `[TwitterAccount.init] ${account.email} のフォローリスト ${followList.length}件を取得しました`
          );
          account.followList = followList;
        }
      } catch (followListError) {
        console.error(
          `[TwitterAccount.init] フォローリストの取得中にエラーが発生しました:`,
          followListError
        );
        // フォローリストの取得に失敗しても処理を続行
        account.followList = [];
      }

      console.log(
        `[TwitterAccount.init] アカウント ${account.email} の初期化が完了しました`
      );
      return account;
    } catch (error) {
      console.error(
        "[TwitterAccount.init] アカウントの初期化中にエラーが発生しました:",
        error
      );
      return null;
    }
  }

  /**
   * アカウント情報を更新する
   * @param data 更新するデータ
   * @returns 更新が成功したかどうか
   */
  async update(data: Partial<ITwitterAccount>): Promise<boolean> {
    try {
      console.log(
        `[TwitterAccount.update] アカウント ${this.email} を更新します`
      );

      if (!this.email) {
        console.error("[TwitterAccount.update] メールアドレスがありません");
        return false;
      }

      // Firestoreでのドキュメントキーとして使用するID
      const accountId = createSafeIdFromEmail(this.email);

      // 現在のドキュメントを取得
      const doc = await db.collection("email_accounts").doc(accountId).get();
      if (!doc.exists) {
        console.error(
          `[TwitterAccount.update] アカウント ${accountId} が見つかりませんでした`
        );
        return false;
      }

      const docData = doc.data();
      if (!docData || !docData.x) {
        console.error(
          `[TwitterAccount.update] アカウント ${accountId} のデータが正しくありません`
        );
        return false;
      }

      // 既存のxデータと更新データをマージ
      const updatedXData = {
        ...docData.x,
        ...data,
        updatedAt: admin.firestore.FieldValue.serverTimestamp() as any,
      };

      // xフィールドを更新
      await db.collection("email_accounts").doc(accountId).update({
        x: updatedXData,
      });

      // インスタンスも更新
      Object.assign(this, data);

      console.log(
        `[TwitterAccount.update] アカウント ${this.email} の更新が完了しました`
      );
      return true;
    } catch (error) {
      console.error(
        `[TwitterAccount.update] アカウント更新中にエラーが発生しました:`,
        error
      );
      return false;
    }
  }
}
