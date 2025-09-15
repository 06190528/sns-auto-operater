import { functions, httpsCallable } from "./firebase";
import { useState, useEffect } from "react";
import { EmailAccountAllInfoModel } from "./models/account";

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [accounts, setAccounts] = useState<EmailAccountAllInfoModel[]>([]);
  const [editableAccounts, setEditableAccounts] = useState<any[]>([]);

  // onCall関数を使ってアカウント一覧を取得
  const fetchAccountsOnCall = async () => {
    try {
      const fetchAllAccountsOnCall = httpsCallable(
        functions,
        "fetchAllAccounts"
      );
      const result: any = await fetchAllAccountsOnCall({ limit: 100 });
      if (result.data.success && Array.isArray(result.data.data)) {
        const models = (result.data.data as any[])
          .map((dto) => {
            try {
              return new EmailAccountAllInfoModel(dto);
            } catch {
              return null;
            }
          })
          .filter(Boolean) as EmailAccountAllInfoModel[];
        setAccounts(models);
        setEditableAccounts(
          models.map((m) => JSON.parse(JSON.stringify(m.accountAllInfo)))
        );
      }
    } catch (error) {
      setMessage("アカウント一覧取得に失敗しました");
    }
  };

  useEffect(() => {
    fetchAccountsOnCall();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("送信中...");

    // onCall関数で新規アカウント作成
    try {
      const createTwitterAccount = httpsCallable(
        functions,
        "createTwitterAccount"
      );
      const result: any = await createTwitterAccount({ email, password, name });
      setMessage(result.data.message || "完了");
      // 追加後に一覧を再取得
      fetchAccountsOnCall();
    } catch (error) {
      setMessage("アカウント作成に失敗しました");
    }
  };

  // 編集用ハンドラ群
  const updateAccountField = (idx: number, path: string[], value: any) => {
    setEditableAccounts((prev) => {
      const next = prev.map((x) => ({ ...x }));
      // 深いパスを安全に作成
      let cur: any = next[idx];
      for (let i = 0; i < path.length - 1; i++) {
        const key = path[i];
        if (cur[key] == null || typeof cur[key] !== "object") cur[key] = {};
        cur = cur[key];
      }
      cur[path[path.length - 1]] = value;
      return next;
    });
  };

  const handleSave = async (idx: number) => {
    const info = editableAccounts[idx];
    const gen = info?.emailAccountInfo?.xAccountGeneralInfo;
    const label = gen ? `${gen.name || ""} <${gen.email || ""}>` : `idx-${idx}`;
    const ok = window.confirm(`この内容を保存しますか？\n${label}`);
    if (!ok) return;
    try {
      const original = accounts[idx]?.accountAllInfo;
      const edited = editableAccounts[idx];
      if (!original || !edited) return;

      // Normalize onSchedule.postScheduler to string[] of HH:MM
      const normalized = JSON.parse(JSON.stringify(edited));
      const ps = normalized?.onSchedule?.postScheduler;
      let arr: string[] = [];
      if (Array.isArray(ps)) {
        arr = ps
          .map((s: any) => String(s))
          .map((s: string) => s.trim())
          .filter((s: string) => s.length > 0);
      } else if (typeof ps === "string") {
        arr = ps
          .split(",")
          .map((s: string) => s.trim())
          .filter((s: string) => s.length > 0);
      } else if (ps == null) {
        arr = [];
      }
      arr = arr.map((t) => {
        const m = t.match(/^(\d{1,2}):(\d{1,2})$/);
        if (!m) return t;
        const hh = String(
          Math.min(23, Math.max(0, parseInt(m[1], 10)))
        ).padStart(2, "0");
        const mm = String(
          Math.min(59, Math.max(0, parseInt(m[2], 10)))
        ).padStart(2, "0");
        return `${hh}:${mm}`;
      });
      normalized.onSchedule = normalized.onSchedule || {};
      normalized.onSchedule.postScheduler = arr;

      const model = new EmailAccountAllInfoModel(original);
      await model.saveToFirestore(normalized);
      setMessage("保存しました");
    } catch (e) {
      console.error(e);
      setMessage("保存に失敗しました");
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: "2rem auto" }}>
      <div>{message}</div>
      <h3>現在登録済みアカウント一覧</h3>
      <div style={{ display: "grid", gap: "12px" }}>
        {accounts.map((m, idx) => {
          const info = editableAccounts[idx];
          const gen = info?.emailAccountInfo?.xAccountGeneralInfo || null;
          const sched = info?.onSchedule || null;
          const sec = info?.secretInfo || null;
          const primaryKey = gen?.email || `idx-${idx}`;
          return (
            <div
              key={primaryKey}
              style={{ padding: 12, border: "1px solid #ccc", borderRadius: 8 }}
            >
              <div style={{ fontWeight: 600, marginBottom: 6 }}>
                {gen?.name || "(no name)"}（{gen?.email || "(no email)"}）
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                <section>
                  <div style={{ fontWeight: 600 }}>Account</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    <input
                      type="text"
                      placeholder="name"
                      value={gen?.name || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["emailAccountInfo", "xAccountGeneralInfo", "name"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="email"
                      placeholder="email"
                      value={gen?.email || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["emailAccountInfo", "xAccountGeneralInfo", "email"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="password"
                      value={gen?.password || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          [
                            "emailAccountInfo",
                            "xAccountGeneralInfo",
                            "password",
                          ],
                          e.target.value
                        )
                      }
                    />
                  </div>
                </section>
                <section>
                  <div style={{ fontWeight: 600 }}>Schedule</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {(Array.isArray(sched?.postScheduler)
                      ? sched?.postScheduler
                      : typeof sched?.postScheduler === "string" &&
                        sched?.postScheduler
                      ? sched?.postScheduler
                          .split(",")
                          .map((s: string) => s.trim())
                          .filter((s: string) => s)
                      : ([] as string[])
                    ).map((t: string, i: number) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                        }}
                      >
                        <input
                          type="time"
                          value={t}
                          onChange={(e) =>
                            setEditableAccounts((prev) => {
                              const next = prev.map((x) => ({ ...x }));
                              const sch =
                                next[idx].onSchedule ||
                                (next[idx].onSchedule = {});
                              const ps: string[] = Array.isArray(
                                sch.postScheduler
                              )
                                ? sch.postScheduler.slice()
                                : [];
                              ps[i] = e.target.value;
                              sch.postScheduler = ps;
                              return next;
                            })
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditableAccounts((prev) => {
                              const next = prev.map((x) => ({ ...x }));
                              const sch =
                                next[idx].onSchedule ||
                                (next[idx].onSchedule = {});
                              const ps: string[] = Array.isArray(
                                sch.postScheduler
                              )
                                ? sch.postScheduler.slice()
                                : [];
                              ps.splice(i, 1);
                              sch.postScheduler = ps;
                              return next;
                            })
                          }
                        >
                          削除
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setEditableAccounts((prev) => {
                          const next = prev.map((x) => ({ ...x }));
                          const sch =
                            next[idx].onSchedule || (next[idx].onSchedule = {});
                          const ps = Array.isArray(sch.postScheduler)
                            ? sch.postScheduler.slice()
                            : typeof sch.postScheduler === "string" &&
                              sch.postScheduler
                            ? sch.postScheduler
                                .split(",")
                                .map((s: string) => s.trim())
                                .filter((s: string) => s)
                            : [];
                          ps.push("00:00");
                          sch.postScheduler = ps;
                          return next;
                        })
                      }
                    >
                      追加
                    </button>
                  </div>
                </section>
                <section>
                  <div style={{ fontWeight: 600 }}>Secrets</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {/* gemini */}
                    <input
                      type="text"
                      placeholder="gemini.api_key"
                      value={sec?.gemini?.api_key || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "gemini", "api_key"],
                          e.target.value
                        )
                      }
                    />
                    {/* dmm */}
                    <input
                      type="text"
                      placeholder="dmm.affiliate_id"
                      value={sec?.dmm?.affiliate_id || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "dmm", "affiliate_id"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="dmm.api_id"
                      value={sec?.dmm?.api_id || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "dmm", "api_id"],
                          e.target.value
                        )
                      }
                    />
                    {/* rakuten */}
                    <input
                      type="text"
                      placeholder="rakuten.affiliate_id"
                      value={sec?.rakuten?.affiliate_id || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "rakuten", "affiliate_id"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="rakuten.application_id"
                      value={sec?.rakuten?.application_id || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "rakuten", "application_id"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="rakuten.application_secret"
                      value={sec?.rakuten?.application_secret || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "rakuten", "application_secret"],
                          e.target.value
                        )
                      }
                    />
                    {/* twitter (x) */}
                    <input
                      type="text"
                      placeholder="twitter.x_client_id"
                      value={sec?.twitter?.x_client_id || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "twitter", "x_client_id"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="twitter.x_client_secret"
                      value={sec?.twitter?.x_client_secret || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "twitter", "x_client_secret"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="twitter.x_api_key"
                      value={sec?.twitter?.x_api_key || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "twitter", "x_api_key"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="twitter.x_api_key_secret"
                      value={sec?.twitter?.x_api_key_secret || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "twitter", "x_api_key_secret"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="twitter.access_token"
                      value={sec?.twitter?.access_token || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "twitter", "access_token"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="twitter.access_token_secret"
                      value={sec?.twitter?.access_token_secret || ""}
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "twitter", "access_token_secret"],
                          e.target.value
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="twitter.expires_at"
                      value={
                        sec?.twitter?.expires_at
                          ? String(sec.twitter.expires_at)
                          : ""
                      }
                      onChange={(e) =>
                        updateAccountField(
                          idx,
                          ["secretInfo", "twitter", "expires_at"],
                          e.target.value
                        )
                      }
                    />
                  </div>
                </section>
                <button onClick={() => handleSave(idx)}>保存</button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 追加フォーム（下部へ移動） */}
      <h2 style={{ marginTop: 24 }}>Twitterアカウント追加　変更したよ</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="メールアドレス"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <br />
        <input
          type="text"
          placeholder="名前"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <br />
        <input
          type="password"
          placeholder="パスワード"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <br />
        <button type="submit">追加</button>
      </form>
    </div>
  );
}

export default App;
