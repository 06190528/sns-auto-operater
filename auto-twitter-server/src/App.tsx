import { useState } from "react";

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("送信中...");

    // Firebase Functions のonCallエンドポイント呼び出し例
    const response = await fetch("/__/functions/v2/createTwitterAccount", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: { email, password, name } }),
    });
    const result = await response.json();
    setMessage(result.message || "完了");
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
    </div>
  );
}

export default App;
