import { db, admin } from "../../config/firebase";
import { TwitterAccount as ITwitterAccount } from "../../types";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import * as util from "util";
import * as childProcess from "child_process";
import * as stream from "stream";

const exec = util.promisify(childProcess.exec);
const pipeline = util.promisify(stream.pipeline);

/**
 * Twitterアカウントを管理するクラス
 */
export class TwitterAccount implements ITwitterAccount {
  email: string = "";
  password: string = "";
  name: string = "";
  // cookie は使わなくなる
  // cookie?: string;
  profilePath?: string; // Chrome Profile のパス
  createdAt?: Date;
  updatedAt?: Date;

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
   * @param email メールアドレス
   * @returns 初期化されたアカウントインスタンス
   */
  static async init(email: string): Promise<TwitterAccount | null> {
    try {
      const accountData = await TwitterAccount.getAccountByEmail(email);
      if (!accountData) {
        console.log(`Account with email ${email} not found`);
        return null;
      }

      return new TwitterAccount(accountData);
    } catch (error) {
      console.error("Error initializing account:", error);
      return null;
    }
  }

  /**
   * メールアドレスからアカウントを取得する
   * @param email メールアドレス
   * @returns アカウントデータ
   */
  static async getAccountByEmail(
    email: string
  ): Promise<ITwitterAccount | null> {
    try {
      // emailでクエリ
      const querySnapshot = await db
        .collection("email_accounts")
        .where("email", "==", email)
        .limit(1)
        .get();

      if (querySnapshot.empty) {
        return null;
      }

      const doc = querySnapshot.docs[0];
      const data = doc.data();

      // xフィールドからアカウント情報を取得
      if (data && data.x) {
        return data.x as ITwitterAccount;
      }

      return null;
    } catch (error) {
      console.error(`Error getting account by email ${email}:`, error);
      return null;
    }
  }

  /**
   * アカウントIDからアカウントを取得する
   * @param accountId アカウントID
   * @returns アカウントデータ
   */
  static async getAccountById(
    accountId: string
  ): Promise<ITwitterAccount | null> {
    try {
      const doc = await db.collection("email_accounts").doc(accountId).get();

      if (!doc.exists) {
        return null;
      }

      const data = doc.data();

      // xフィールドからアカウント情報を取得
      if (data && data.x) {
        return data.x as ITwitterAccount;
      }

      return null;
    } catch (error) {
      console.error(`Error getting account by ID ${accountId}:`, error);
      return null;
    }
  }

  /**
   * 新しいアカウントを作成する
   * @param accountData アカウントデータ
   * @returns 作成されたアカウントインスタンス
   */
  static async create(
    accountData: Partial<ITwitterAccount>
  ): Promise<TwitterAccount | null> {
    try {
      if (!accountData.email) {
        throw new Error("Email is required");
      }

      // すでに存在するか確認
      const existingAccount = await TwitterAccount.getAccountByEmail(
        accountData.email
      );
      if (existingAccount) {
        console.log(`Account with email ${accountData.email} already exists`);
        return new TwitterAccount(existingAccount);
      }

      // アカウントIDを生成（メールアドレスの@前の部分を使用）
      const accountId = accountData.email.split("@")[0];

      // タイムスタンプを追加
      const data = {
        ...accountData,
        createdAt: admin.firestore.FieldValue.serverTimestamp() as any,
        updatedAt: admin.firestore.FieldValue.serverTimestamp() as any,
      };

      // xフィールドにアカウントデータを格納
      const docData = {
        email: accountData.email,
        x: data,
      };

      // Firestoreに保存
      await db.collection("email_accounts").doc(accountId).set(docData);

      console.log(`Account ${accountData.email} created successfully`);
      return new TwitterAccount(data);
    } catch (error) {
      console.error("Error creating account:", error);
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
      // アカウントIDを取得
      const accountId = this.email.split("@")[0];

      // 現在のドキュメントを取得
      const doc = await db.collection("email_accounts").doc(accountId).get();
      if (!doc.exists) {
        console.error(`Account document ${accountId} not found`);
        return false;
      }

      const docData = doc.data();
      if (!docData || !docData.x) {
        console.error(`Account data or x field not found for ${accountId}`);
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

      console.log(`Account ${this.email} updated successfully`);
      return true;
    } catch (error) {
      console.error("Error updating account:", error);
      return false;
    }
  }

  /**
   * Chrome Profileを保存する
   * @param profilePath Chrome Profileのパス
   * @returns 保存が成功したかどうか
   */
  async saveProfile(profilePath: string): Promise<boolean> {
    try {
      const accountId = this.email.split("@")[0];
      const tempZipPath = path.join(os.tmpdir(), `${accountId}-profile.zip`);

      console.log(
        `Zipping Chrome profile from ${profilePath} to ${tempZipPath}`
      );

      // プロファイルをZIP化
      await exec(`zip -r "${tempZipPath}" "${profilePath}"`);

      console.log(`Chrome profile zipped successfully`);

      // Firebase Storageにアップロード
      const bucket = admin.storage().bucket();
      const destination = `profiles/${accountId}-profile.zip`;

      await bucket.upload(tempZipPath, {
        destination,
        metadata: {
          contentType: "application/zip",
        },
      });

      console.log(
        `Chrome profile uploaded to Firebase Storage: ${destination}`
      );

      // 一時ファイルを削除
      fs.unlinkSync(tempZipPath);

      // アカウント情報を更新
      const result = await this.update({ profilePath: destination });

      return result;
    } catch (error) {
      console.error("Error saving Chrome profile:", error);
      return false;
    }
  }

  /**
   * Chrome Profileをダウンロードして解凍する
   * @param destinationDir 解凍先のディレクトリ
   * @returns 解凍されたプロファイルのパス、失敗した場合はnull
   */
  async downloadProfile(destinationDir: string): Promise<string | null> {
    try {
      if (!this.profilePath) {
        console.error("No profile path available for this account");
        return null;
      }

      const bucket = admin.storage().bucket();
      const tempZipPath = path.join(
        os.tmpdir(),
        path.basename(this.profilePath)
      );

      console.log(
        `Downloading Chrome profile from ${this.profilePath} to ${tempZipPath}`
      );

      // Firebase Storageからダウンロード
      await bucket
        .file(this.profilePath)
        .download({ destination: tempZipPath });

      // 解凍先ディレクトリを作成
      if (!fs.existsSync(destinationDir)) {
        fs.mkdirSync(destinationDir, { recursive: true });
      }

      console.log(`Unzipping Chrome profile to ${destinationDir}`);

      // ZIPを解凍
      await exec(`unzip -o "${tempZipPath}" -d "${destinationDir}"`);

      console.log(`Chrome profile downloaded and unzipped successfully`);

      // 一時ファイルを削除
      fs.unlinkSync(tempZipPath);

      return destinationDir;
    } catch (error) {
      console.error("Error downloading Chrome profile:", error);
      return null;
    }
  }

  /**
   * アカウントを削除する
   * @returns 削除が成功したかどうか
   */
  async delete(): Promise<boolean> {
    try {
      // アカウントIDを取得
      const accountId = this.email.split("@")[0];

      // プロファイルが存在する場合、Storageからも削除
      if (this.profilePath) {
        try {
          const bucket = admin.storage().bucket();
          await bucket.file(this.profilePath).delete();
          console.log(
            `Chrome profile deleted from Firebase Storage: ${this.profilePath}`
          );
        } catch (storageError) {
          console.error(
            "Error deleting Chrome profile from storage:",
            storageError
          );
          // ストレージからの削除に失敗してもFirestoreからの削除は進める
        }
      }

      // Firestoreから削除
      await db.collection("email_accounts").doc(accountId).delete();

      console.log(`Account ${this.email} deleted successfully`);
      return true;
    } catch (error) {
      console.error("Error deleting account:", error);
      return false;
    }
  }

  /**
   * すべてのアカウントを取得する
   * @param limit 取得する最大数
   * @returns アカウントインスタンスの配列
   */
  static async getAllAccounts(limit = 100): Promise<TwitterAccount[]> {
    try {
      const querySnapshot = await db
        .collection("email_accounts")
        .limit(limit)
        .get();

      const accounts: TwitterAccount[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data && data.x) {
          accounts.push(new TwitterAccount(data.x as ITwitterAccount));
        }
      });

      return accounts;
    } catch (error) {
      console.error("Error getting all accounts:", error);
      return [];
    }
  }
}
