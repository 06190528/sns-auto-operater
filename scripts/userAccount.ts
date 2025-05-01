import { db, admin } from "../config/firebase";
import { TwitterAccount } from "../src/models/TwitterAccount";
import {
  FollowUser,
  TwitterAccount as ITwitterAccount,
  TwitterApi,
} from "../types";
import { createSafeIdFromEmail } from "../utils";
import { getCurrentEnvironment } from "../utils";

/**
 * Twitterアカウント情報を作成してFirestoreに保存する
 *
 * @param email メールアドレス
 * @param password パスワード
 * @param name アカウント名
 * @param followList フォローリスト（オプション）
 * @returns 作成したアカウントの保存が成功したかどうか
 */
export async function createAccount(
  email: string,
  password: string,
  name: string,
  followList?: FollowUser[]
): Promise<boolean> {
  try {
    console.log(`[createAccount] アカウント ${email} を作成します`);

    if (!email) {
      console.error("[createAccount] メールアドレスが指定されていません");
      return false;
    }

    // 現在の日時を設定
    const now = new Date();

    // TwitterAccountオブジェクトを作成 (ITwitterAccount型に適合)
    const accountData: ITwitterAccount = {
      email,
      password,
      name,
      createdAt: now,
      updatedAt: now,
    };

    // followListが指定されている場合は設定
    if (followList) {
      accountData.followList = followList;
    }

    // profilePathとcookieは未定義のまま

    // Firestoreでのドキュメントキーとして使用するID
    const accountId = createSafeIdFromEmail(email);

    // x フィールド内にアカウントデータを保存
    await db.collection("email_accounts").doc(accountId).set({
      x: accountData,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(
      `[createAccount] アカウント ${email} の作成と保存が完了しました`
    );
    return true;
  } catch (error) {
    console.error(
      `[createAccount] アカウント作成中にエラーが発生しました:`,
      error
    );
    return false;
  }
}

/**
 * Firestoreのemail_accountsコレクションからすべてのアカウント情報を取得する
 *
 * @param limit 取得する最大数（デフォルト: 100）
 * @returns TwitterAccountの配列
 */
export async function fetchAllAccounts(
  limit: number = 100
): Promise<TwitterAccount[]> {
  try {
    console.log(
      `[fetchAllAccounts] email_accountsコレクションからアカウント情報を取得します（最大${limit}件）`
    );

    const querySnapshot = await db
      .collection("email_accounts")
      .limit(limit)
      .get();

    if (querySnapshot.empty) {
      console.log("[fetchAllAccounts] アカウントが見つかりませんでした");
      return [];
    }

    const accounts: TwitterAccount[] = [];

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data && data.x) {
        // xフィールドからアカウント情報を取得
        accounts.push(new TwitterAccount(data.x));
      } else if (data && data.email) {
        // 古い形式のデータ（xフィールドがない場合）
        console.warn(
          `[fetchAllAccounts] アカウント ${data.email} にxフィールドがありません`
        );
      }
    });

    console.log(
      `[fetchAllAccounts] ${accounts.length}件のアカウントを取得しました`
    );

    // アカウント情報を表示
    accounts.forEach((account, index) => {
      console.log(
        `[${index + 1}] Email: ${account.email}, Name: ${
          account.name
        }, Profile: ${generateProfilePath(account)}`
      );
    });

    return accounts;
  } catch (error) {
    console.error(
      "[fetchAllAccounts] アカウント情報の取得に失敗しました:",
      error
    );
    return [];
  }
}

export function generateProfilePath(account: TwitterAccount): string {
  const safeId = createSafeIdFromEmail(account.email);
  const environment = getCurrentEnvironment();
  return `profiles/${environment}/${safeId}/profile.zip`;
}

/**
 * XのAPI認証情報をFirestoreのsecretsコレクションに保存する
 *
 * @param email メールアドレス（アカウント識別用）
 * @param apiCredentials X(Twitter)のAPI認証情報
 * @returns 保存操作が成功したかどうか
 */
export async function saveXSecrets(
  email: string,
  apiCredentials: TwitterApi
): Promise<boolean> {
  try {
    console.log(
      `[saveXSecrets] アカウント ${email} のシークレット情報を保存します`
    );

    if (!email) {
      console.error("[saveXSecrets] メールアドレスが指定されていません");
      return false;
    }

    // Firestoreでのドキュメントキーとして使用するID
    const safeId = createSafeIdFromEmail(email);

    // シークレット情報をまとめたオブジェクトを作成
    const secretData = {
      x: apiCredentials,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    // secretsコレクションに保存
    await db.collection("secrets").doc(safeId).set(secretData);

    console.log(
      `[saveXSecrets] アカウント ${email} のシークレット情報の保存が完了しました`
    );
    return true;
  } catch (error) {
    console.error(
      `[saveXSecrets] シークレット情報の保存中にエラーが発生しました:`,
      error
    );
    return false;
  }
}

// createAccount("raryuhe@rapt.be", "wuhdyh-dipwaq-nUppe1", "22NxGq11mH63316");

// // APIキーをFirestoreに保存する（実行例）
// const twitterApiCredentials: TwitterApi = {
//   x_client_id: "NWthb04yUGNXYU9ZRWRFRkJmUFA6MTpjaQ",
//   x_client_secret: "C_jhWw4-oaklEI8mEikEdj3QGCzjqkBdOOWqKpSq3rjhIvmvNB",
//   x_api_key: "a7fns4TlLfSlDysmRxR7dSfya",
//   x_api_key_secret: "qz1BH4POM9mUe8kkDaqtEqCpicb6TT6coqqt4LgaemevoZNkYi",
// };

// saveXSecrets("raryuhe@rapt.be", twitterApiCredentials);

// // アカウント作成のテスト呼び出し
