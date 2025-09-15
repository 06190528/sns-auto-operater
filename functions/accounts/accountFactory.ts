import { AbstractAccount } from "./abstractAccount";
// import { RecommendedNewActressesAccount } from "./raryuhe@rapt.be";

/**
 * メールアドレスに基づいて適切なアカウントクラスのインスタンスを生成するファクトリークラス
 */
export class AccountFactory {
  /**
   * メールアドレスに基づいて適切なアカウントクラスのインスタンスを生成する
   * @param email アカウントのメールアドレス
   * @returns AbstractAccountを継承したアカウントクラスのインスタンス、または未対応の場合はnull
   */
  static createAccount(email: string): AbstractAccount | null {
    // メールアドレスをトリミングして小文字化
    const normalizedEmail = email.trim().toLowerCase();

    // メールアドレスに応じて適切なアカウントクラスのインスタンスを生成
    switch (normalizedEmail) {
      // case "raryuhe@rapt.be":
      //   return new RecommendedNewActressesAccount();

      // 他のアカウントクラスはここに追加していく
      // case "example@example.com":
      //   return new ExampleAccount();

      default:
        console.error(`未対応のメールアドレスです: ${email}`);
        return null;
    }
  }

  /**
   * サポートされているすべてのメールアドレスのリストを取得する
   * @returns サポートされているメールアドレスの配列
   */
  static getSupportedEmails(): string[] {
    return [
      "raryuhe@rapt.be",
      // 他のサポートしているメールアドレスをここに追加
    ];
  }

  /**
   * 特定のメールアドレスがサポートされているかどうかを確認する
   * @param email 確認するメールアドレス
   * @returns サポートされている場合はtrue、そうでない場合はfalse
   */
  static isSupported(email: string): boolean {
    const normalizedEmail = email.trim().toLowerCase();
    return this.getSupportedEmails().includes(normalizedEmail);
  }
}
