import { db } from "../config/firebase";
import { TwitterAccount } from "../src/models/TwitterAccount";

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
        }, Profile: ${account.profilePath ? "有り" : "無し"}`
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
