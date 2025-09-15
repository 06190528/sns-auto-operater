import { createSafeId } from "../common";
import type { EmailAccountAllInfoType } from "../../../functions/src/types";
import { db, functions, httpsCallable } from "../firebase";
import {
  doc,
  setDoc,
  updateDoc,
  deleteField,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

/**
 * EmailAccountAllInfo クラス
 * Emailアカウントの情報を一つのインスタンスで管理する
 */
export class EmailAccountAllInfoModel {
  /**
   * アカウント基本情報
   */
  accountAllInfo: EmailAccountAllInfoType;

  constructor(accountAllInfo: EmailAccountAllInfoType) {
    this.accountAllInfo = accountAllInfo;
  }

  /**
   * 現在のモデル状態を Firestore に保存する
   * @param newAccountAllInfo 新しいアカウント情報
   */
  async saveToFirestore(
    newAccountAllInfo: EmailAccountAllInfoType
  ): Promise<void> {
    if (!this.accountAllInfo) {
      throw new Error("accountAllInfo is empty");
    }

    const prev = this.accountAllInfo;
    const next = newAccountAllInfo;

    const getEmail = () =>
      next?.emailAccountInfo?.xAccountGeneralInfo?.email ||
      prev?.emailAccountInfo?.xAccountGeneralInfo?.email ||
      null;

    const email = getEmail();
    if (!email) {
      throw new Error("email is required to save");
    }

    const safeId = createSafeId(email);

    const batch = writeBatch(db);
    const now = serverTimestamp();
    const del = deleteField();

    console.log("now", now);
    console.log("del", del);

    const hasChanged = (a: any, b: any) => {
      if (a === b) return false;
      // 比較は緩く、配列/オブジェクトはJSONで比較
      const ta = typeof a,
        tb = typeof b;
      if ((ta === "object" && a) || (tb === "object" && b)) {
        try {
          return JSON.stringify(a) !== JSON.stringify(b);
        } catch {
          return true;
        }
      }
      return true;
    };

    // 1) email_accounts
    const emailAccountsRef = doc(db, "email_accounts", safeId);
    const prevX = prev?.emailAccountInfo?.xAccountGeneralInfo || null;
    const nextX = next?.emailAccountInfo?.xAccountGeneralInfo || null;
    const emailAccountsUpdate: Record<string, any> = {};

    if (nextX) {
      if (hasChanged(prevX?.email, nextX.email))
        emailAccountsUpdate["x.email"] = nextX.email || "";
      if (hasChanged(prevX?.name, nextX.name))
        emailAccountsUpdate["x.name"] = nextX.name || "";
      if (hasChanged(prevX?.password, nextX.password))
        emailAccountsUpdate["x.password"] = nextX.password || "";
      // x.createdAt は触らない。変更があるときのみ x.updatedAt と 直下 updatedAt を付与
      if (Object.keys(emailAccountsUpdate).length > 0) {
        emailAccountsUpdate["x.updatedAt"] = now;
        emailAccountsUpdate["updatedAt"] = now;
      }
    } else if (prevX && next?.emailAccountInfo?.xAccountGeneralInfo === null) {
      // x サブツリーを削除
      emailAccountsUpdate["x"] = del;
      emailAccountsUpdate["updatedAt"] = now;
    }

    if (Object.keys(emailAccountsUpdate).length > 0) {
      batch.set(emailAccountsRef, emailAccountsUpdate, { merge: true });
    }

    // 2) onSchedule
    const onScheduleRef = doc(db, "onSchedule", safeId);
    const prevSch = prev?.onSchedule?.postScheduler ?? null;
    const nextSch = next?.onSchedule?.postScheduler ?? null;
    const onScheduleUpdate: Record<string, any> = {};
    if (hasChanged(prevSch, nextSch)) {
      if (nextSch === null) {
        onScheduleUpdate["postScheduler"] = del;
      } else {
        onScheduleUpdate["postScheduler"] = nextSch;
      }
    }
    // 既存データ構造に合わせ、email は保持（変更時のみ更新）
    const prevEmailInSch = (prev as any)?.email ?? email;
    if (hasChanged(prevEmailInSch, email)) {
      onScheduleUpdate["email"] = email;
    }
    if (Object.keys(onScheduleUpdate).length > 0) {
      batch.set(onScheduleRef, onScheduleUpdate, { merge: true });
    }

    // 3) secrets
    const secretsRef = doc(db, "secrets", safeId);
    const prevS = prev?.secretInfo;
    const nextS = next?.secretInfo;
    const secretsUpdate: Record<string, any> = {};

    // gemini
    const prevGem = prevS?.gemini ?? null;
    const nextGem = nextS?.gemini ?? null;
    if (hasChanged(prevGem, nextGem)) {
      if (!nextGem) secretsUpdate["gemini"] = del;
      else secretsUpdate["gemini"] = { api_key: nextGem.api_key || "" };
    }

    // dmm
    const prevDmm = prevS?.dmm ?? null;
    const nextDmm = nextS?.dmm ?? null;
    if (hasChanged(prevDmm, nextDmm)) {
      if (!nextDmm) secretsUpdate["dmm"] = del;
      else
        secretsUpdate["dmm"] = {
          affiliate_id: nextDmm.affiliate_id || "",
          api_id: nextDmm.api_id || "",
        };
    }

    // rakuten
    const prevRak = prevS?.rakuten ?? null;
    const nextRak = nextS?.rakuten ?? null;
    if (hasChanged(prevRak, nextRak)) {
      if (!nextRak) secretsUpdate["rakuten"] = del;
      else
        secretsUpdate["rakuten"] = {
          affiliate_id: nextRak.affiliate_id || "",
          application_id: nextRak.application_id || "",
          application_secret: nextRak.application_secret || "",
        };
    }

    // twitter (x)
    const prevTw = prevS?.twitter ?? null;
    const nextTw = nextS?.twitter ?? null;
    if (hasChanged(prevTw, nextTw)) {
      if (!nextTw) {
        secretsUpdate["x"] = del;
      } else {
        const exp =
          nextTw.expires_at && (nextTw.expires_at as any).toDate?.()
            ? (nextTw.expires_at as any).toDate()
            : nextTw.expires_at || null;
        secretsUpdate["x"] = {
          x_client_id: nextTw.x_client_id || "",
          x_client_secret: nextTw.x_client_secret || "",
          x_api_key: nextTw.x_api_key || "",
          x_api_key_secret: nextTw.x_api_key_secret || "",
          access_token: nextTw.access_token || "",
          access_token_secret: nextTw.access_token_secret || "",
          // createdAt は触らない
          expires_at: exp,
        };
      }
    }

    // secrets の updatedAt（変更があった場合のみ）
    if (Object.keys(secretsUpdate).length > 0) {
      secretsUpdate["updatedAt"] = now; // createdAt は触らない
      batch.set(secretsRef, secretsUpdate, { merge: true });
    }

    // 変更が1つもなければ何もしない
    if (
      Object.keys(emailAccountsUpdate).length === 0 &&
      Object.keys(onScheduleUpdate).length === 0 &&
      Object.keys(secretsUpdate).length === 0
    ) {
      return;
    }

    // ローカル状態を更新（浅い置換）
    this.accountAllInfo = {
      ...prev,
      ...next,
      emailAccountInfo: {
        ...(prev?.emailAccountInfo || null),
        ...(next?.emailAccountInfo || null),
        xAccountGeneralInfo: next?.emailAccountInfo?.xAccountGeneralInfo
          ? {
              email: next.emailAccountInfo.xAccountGeneralInfo.email || "",
              name: next.emailAccountInfo.xAccountGeneralInfo.name || "",
              password:
                next.emailAccountInfo.xAccountGeneralInfo.password || "",
              createdAt:
                next.emailAccountInfo.xAccountGeneralInfo.createdAt ??
                prev?.emailAccountInfo?.xAccountGeneralInfo?.createdAt ??
                null,
              updatedAt:
                next.emailAccountInfo.xAccountGeneralInfo.updatedAt ??
                prev?.emailAccountInfo?.xAccountGeneralInfo?.updatedAt ??
                null,
            }
          : prev?.emailAccountInfo?.xAccountGeneralInfo
          ? {
              email: prev.emailAccountInfo.xAccountGeneralInfo.email || "",
              name: prev.emailAccountInfo.xAccountGeneralInfo.name || "",
              password:
                prev.emailAccountInfo.xAccountGeneralInfo.password || "",
              createdAt:
                prev.emailAccountInfo.xAccountGeneralInfo.createdAt ?? null,
              updatedAt:
                prev.emailAccountInfo.xAccountGeneralInfo.updatedAt ?? null,
            }
          : null,
      },
      onSchedule: {
        postScheduler:
          next?.onSchedule?.postScheduler ??
          prev?.onSchedule?.postScheduler ??
          null,
      },
      secretInfo: {
        gemini: next?.secretInfo?.gemini
          ? { api_key: next.secretInfo.gemini.api_key || "" }
          : prev?.secretInfo?.gemini
          ? { api_key: prev.secretInfo.gemini.api_key || "" }
          : null,
        dmm: next?.secretInfo?.dmm
          ? {
              affiliate_id: next.secretInfo.dmm.affiliate_id || "",
              api_id: next.secretInfo.dmm.api_id || "",
            }
          : prev?.secretInfo?.dmm
          ? {
              affiliate_id: prev.secretInfo.dmm.affiliate_id || "",
              api_id: prev.secretInfo.dmm.api_id || "",
            }
          : null,
        rakuten: next?.secretInfo?.rakuten
          ? {
              affiliate_id: next.secretInfo.rakuten.affiliate_id || "",
              application_id: next.secretInfo.rakuten.application_id || "",
              application_secret:
                next.secretInfo.rakuten.application_secret || "",
            }
          : prev?.secretInfo?.rakuten
          ? {
              affiliate_id: prev.secretInfo.rakuten.affiliate_id || "",
              application_id: prev.secretInfo.rakuten.application_id || "",
              application_secret:
                prev.secretInfo.rakuten.application_secret || "",
            }
          : null,
        twitter: next?.secretInfo?.twitter
          ? {
              x_client_id: next.secretInfo.twitter.x_client_id || "",
              x_client_secret: next.secretInfo.twitter.x_client_secret || "",
              x_api_key: next.secretInfo.twitter.x_api_key || "",
              x_api_key_secret: next.secretInfo.twitter.x_api_key_secret || "",
              access_token: next.secretInfo.twitter.access_token || "",
              access_token_secret:
                next.secretInfo.twitter.access_token_secret || "",
              expires_at: next.secretInfo.twitter.expires_at ?? null,
            }
          : prev?.secretInfo?.twitter
          ? {
              x_client_id: prev.secretInfo.twitter.x_client_id || "",
              x_client_secret: prev.secretInfo.twitter.x_client_secret || "",
              x_api_key: prev.secretInfo.twitter.x_api_key || "",
              x_api_key_secret: prev.secretInfo.twitter.x_api_key_secret || "",
              access_token: prev.secretInfo.twitter.access_token || "",
              access_token_secret:
                prev.secretInfo.twitter.access_token_secret || "",
              expires_at: prev.secretInfo.twitter.expires_at ?? null,
            }
          : null,
      },
    };

    await batch.commit();
  }
}
