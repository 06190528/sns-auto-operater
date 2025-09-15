import { functions, httpsCallable } from "./firebase";
import { useState, useEffect } from "react";

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [accounts, setAccounts] = useState<{ email: string; name: string }[]>(
    []
  );

  // onCall関数を使ってアカウント一覧を取得
  const fetchAccountsOnCall = async () => {
    try {
      const fetchAllAccountsOnCall = httpsCallable(
        functions,
        "fetchAllAccountsOnCall"
      );
      const result: any = await fetchAllAccountsOnCall({ limit: 100 });
      if (result.data.success && Array.isArray(result.data.data)) {
        setAccounts(result.data.data);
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

  return (
    <div style={{ maxWidth: 400, margin: "2rem auto" }}>
      <h2>Twitterアカウント追加</h2>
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
      <div>{message}</div>
      <h3>現在登録済みアカウント一覧</h3>
      <ul>
        {accounts.map((acc) => (
          <li key={acc.email}>
            {acc.name}（{acc.email}）
          </li>
        ))}
      </ul>
    </div>
  );
}

export default App;
