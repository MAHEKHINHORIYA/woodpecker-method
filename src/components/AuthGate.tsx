import React, { useMemo, useState } from "react";
import { Crown, LogIn, Mail, ShieldCheck, User, UserPlus } from "lucide-react";
import { getProfileQuickStats, loadAccounts } from "../state/woodpecker";

interface AuthGateProps {
  onLogin: (email: string, name?: string) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onLogin }) => {
  const accounts = useMemo(() => loadAccounts(), []);
  const [email, setEmail] = useState(accounts[0]?.email ?? "");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@") || trimmed.length < 5) {
      setError("Please enter any email address (e.g. you@woodpecker.local).");
      return;
    }
    setError("");
    onLogin(trimmed, name.trim() || undefined);
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-emblem">
            <Crown size={22} />
          </div>
          <div>
            <h1>The Woodpecker Method</h1>
            <p>1,128 Chess Tactics · 7-Cycle Speed Trainer</p>
          </div>
        </div>

        <div className="auth-badge">
          <ShieldCheck size={15} />
          <span>
            Private local account — saves your puzzle history, cycle progress,
            and time logs per email in this browser.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label className="auth-field">
            <span>Email Address (any real or fake email works)</span>
            <div className="auth-input-wrap">
              <Mail size={16} />
              <input
                type="email"
                placeholder="player@woodpecker.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </label>

          <label className="auth-field">
            <span>Display Name (optional)</span>
            <div className="auth-input-wrap">
              <User size={16} />
              <input
                type="text"
                placeholder="e.g. Mahek"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </label>

          {error && <div className="feedback-banner wrong">{error}</div>}

          <button type="submit" className="btn-gold full-width">
            <LogIn size={16} />
            <span>Sign In &amp; Open Trainer</span>
          </button>
        </form>

        <button
          type="button"
          className="btn-subtle full-width mt-8"
          onClick={() => onLogin("demo@woodpecker.local", "Demo Player")}
        >
          <UserPlus size={16} />
          <span>Quick Enter as demo@woodpecker.local</span>
        </button>

        {accounts.length > 0 && (
          <div className="saved-profiles-section">
            <div className="saved-profiles-label">Saved Profiles on This Device</div>
            <div className="saved-profiles-list">
              {accounts.map((acc) => {
                const stats = getProfileQuickStats(acc.email);
                return (
                  <button
                    key={acc.email}
                    type="button"
                    className="saved-profile-row"
                    onClick={() => onLogin(acc.email, acc.name)}
                  >
                    <div>
                      <div className="saved-profile-name">{acc.name}</div>
                      <div className="saved-profile-email">{acc.email}</div>
                    </div>
                    <div className="saved-profile-stats">
                      <span>{stats.solvedCount} solved</span>
                      <span>·</span>
                      <span>{stats.totalMinutes} min</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
