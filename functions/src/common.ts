import { AccountFactory } from "../accounts/accountFactory";

/**
 * メールアドレスに基づいて適切なアカウントクラスのインスタンスを生成し、post関数を実行する
 * @param email アカウントのメールアドレス
 * @returns post処理の結果。成功した場合はtrue、失敗した場合はfalse
 */
export async function postCommonByEmail(email: string): Promise<boolean> {
  try {
    console.log(`[postCommonByEmail] ${email} のpost関数を実行します`);

    // ファクトリーを使ってアカウントインスタンスを生成
    const account = AccountFactory.createAccount(email);

    // アカウントが生成できない場合はエラー
    if (!account) {
      console.error(
        `[postCommonByEmail] ${email} は未対応のメールアドレスです`
      );
      return false;
    }

    // アカウントのpost関数を実行
    const result = await account.post();

    console.log(`[postCommonByEmail] ${email} のpost関数実行結果: ${result}`);
    return result;
  } catch (error) {
    console.error(
      `[postCommonByEmail] ${email} のpost関数実行中にエラーが発生しました:`,
      error
    );
    return false;
  }
}
