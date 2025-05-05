import { AccountFactory } from "../accounts/accountFactory";
import * as admin from "firebase-admin";
import axios from "axios";
import { getFirestore } from "./utils/firebase";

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

/**
 * スケジュールに基づいて投稿処理を実行する
 * Firestoreのスケジュール情報を取得し、現在時刻から1時間以内の投稿予定があれば実行する
 * @returns 処理結果。1つ以上のアカウントで投稿処理を実行した場合はtrue
 */
export async function postOnScheduleOrigin(): Promise<boolean> {
  try {
    console.log(
      "[postOnScheduleOrigin] スケジュールに基づく投稿処理を開始します"
    );

    // 現在の時刻を取得（日本時間で設定）
    const now = new Date();
    // JSTに変換（UTCに9時間を加算）
    const jstOffset = 9 * 60; // 9時間をminutes単位で
    const jstNow = new Date(now.getTime() + jstOffset * 60000);

    const ago = new Date(jstNow);
    ago.setMinutes(jstNow.getMinutes() - 30);
    const agoHour = ago.getHours();
    const agoMinute = ago.getMinutes();

    // 現在時刻をHH:MM形式に変換
    const agoTimeString = `${agoHour.toString().padStart(2, "0")}:${agoMinute
      .toString()
      .padStart(2, "0")}`;
    console.log(`[postOnScheduleOrigin] 30分前の時刻: ${agoTimeString}`);

    // 30分後の時刻を計算
    const thirtyMinutesLater = new Date(jstNow);
    thirtyMinutesLater.setMinutes(jstNow.getMinutes() + 30);
    const laterHour = thirtyMinutesLater.getHours();
    const laterMinute = thirtyMinutesLater.getMinutes();

    // 30分後の時刻をHH:MM形式に変換
    const thirtyMinutesLaterTimeString = `${laterHour
      .toString()
      .padStart(2, "0")}:${laterMinute.toString().padStart(2, "0")}`;
    console.log(
      `[postOnScheduleOrigin] 30分後の時刻: ${thirtyMinutesLaterTimeString}`
    );
    console.log(`[postOnScheduleOrigin] 現在のUTC時刻: ${now.toISOString()}`);
    console.log(
      `[postOnScheduleOrigin] 変換後のJST時刻: ${jstNow.toISOString()}`
    );

    // Firestoreからスケジュール情報を取得
    const db = getFirestore();
    const schedulesSnapshot = await db.collection("onSchedule").get();

    if (schedulesSnapshot.empty) {
      console.log(
        "[postOnScheduleOrigin] スケジュール情報が登録されていません"
      );
      return false;
    }

    // 実行したアカウントの数をカウント
    let executedCount = 0;

    // 各スケジュールを処理
    for (const doc of schedulesSnapshot.docs) {
      const data = doc.data();
      console.log(
        `[postOnScheduleOrigin] スケジュール情報: ${JSON.stringify(data)}`
      );

      // emailフィールドを取得
      const email = data.email;

      // postSchedulerフィールドの取得 - 配列または文字列の可能性
      let postSchedules: string[] = [];

      if (data.postScheduler) {
        if (Array.isArray(data.postScheduler)) {
          // 配列の場合はそのまま使用
          postSchedules = data.postScheduler;
        } else if (typeof data.postScheduler === "string") {
          // 文字列の場合は1要素の配列に変換
          postSchedules = [data.postScheduler];
        }
      }

      console.log(`[postOnScheduleOrigin] email: ${email}`);
      console.log(
        `[postOnScheduleOrigin] postSchedules: ${postSchedules.join(", ")}`
      );

      if (!email || postSchedules.length === 0) {
        console.log(`[postOnScheduleOrigin] スケジュール情報が不正: ${doc.id}`);
        continue;
      }

      console.log(
        `[postOnScheduleOrigin] アカウント ${email} のスケジュールを確認: ${postSchedules.join(
          ", "
        )}`
      );

      // 現在時刻から1時間以内のスケジュールがあるか確認
      const shouldExecute = postSchedules.some((schedule) => {
        // 時間の比較（"HH:MM"形式を想定）
        console.log(`[postOnScheduleOrigin] agoTimeString: ${agoTimeString}`);
        console.log(
          `[postOnScheduleOrigin] thirtyMinutesLaterTimeString: ${thirtyMinutesLaterTimeString}`
        );
        console.log(`[postOnScheduleOrigin] schedule: ${schedule}`);
        if (
          agoTimeString <= schedule &&
          schedule <= thirtyMinutesLaterTimeString
        ) {
          console.log(`[postOnScheduleOrigin] 実行対象の時間です: ${schedule}`);
          return true;
        }
        return false;
      });

      // 実行条件を満たしている場合、投稿処理を実行
      if (shouldExecute) {
        console.log(
          `[postOnScheduleOrigin] アカウント ${email} の投稿処理を実行します`
        );

        try {
          // Cloud Functionsのエンドポイントを呼び出す（awaitを外して非同期で実行）
          axios
            .post(
              "https://us-central1-sns-auto-operater.cloudfunctions.net/postByEmail",
              { email }
            )
            .then((response) => {
              if (response.data.success) {
                console.log(
                  `[postOnScheduleOrigin] アカウント ${email} の投稿処理が成功しました`
                );
                executedCount++;
              } else {
                console.error(
                  `[postOnScheduleOrigin] アカウント ${email} の投稿処理が失敗しました:`,
                  response.data
                );
              }
            })
            .catch((error) => {
              console.error(
                `[postOnScheduleOrigin] アカウント ${email} の投稿APIリクエスト中にエラーが発生しました:`,
                error
              );
            });

          // 非同期実行なので、ここでカウントを増やす
          executedCount++;
          console.log(
            `[postOnScheduleOrigin] アカウント ${email} の投稿処理をバックグラウンドで実行開始`
          );
        } catch (error) {
          console.error(
            `[postOnScheduleOrigin] アカウント ${email} の投稿処理の開始に失敗しました:`,
            error
          );
        }
      } else {
        console.log(
          `[postOnScheduleOrigin] アカウント ${email} の投稿時間ではありません`
        );
      }
    }

    console.log(
      `[postOnScheduleOrigin] 処理完了。${executedCount}件のアカウントで投稿処理を実行しました`
    );
    return executedCount > 0;
  } catch (error) {
    console.error(
      "[postOnScheduleOrigin] 処理中にエラーが発生しました:",
      error
    );
    return false;
  }
}
