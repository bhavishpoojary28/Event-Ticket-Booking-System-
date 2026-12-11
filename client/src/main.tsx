import { StrictMode, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import "./styles.css";

async function register(form: HTMLFormElement) {
  const body = Object.fromEntries(new FormData(form));
  const response = await fetch(`${import.meta.env.VITE_API_URL ?? ""}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message ?? "Registration could not be completed.");
}

function Registration() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [registered, setRegistered] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      await register(event.currentTarget);
      setRegistered(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Registration could not be completed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="main" className="admission-grid">
      <section className="admission-heading" aria-labelledby="registration-title">
        <p className="section-label">Doorline accounts</p>
        <h1 id="registration-title">Create your account<span>.</span></h1>
      </section>
      <section className="form-panel" aria-label="Registration">
        {registered ? <p role="status">Account created.</p> : (
          <form className="grid gap-5" onSubmit={submit}>
            <label>Full name<input name="name" autoComplete="name" required maxLength={120} /></label>
            <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={12} aria-describedby="password-hint" /></label>
            <p id="password-hint" className="hint">Use at least 12 characters.</p>
            {message && <p role="alert" className="error">{message}</p>}
            <button className="primary" disabled={pending}>{pending ? "Creating account…" : "Create account"}</button>
          </form>
        )}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="masthead"><Link to="/register" className="wordmark">doorline<span>.</span></Link></header>
      <Routes>
        <Route path="/register" element={<Registration />} />
        <Route path="*" element={<Navigate to="/register" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
