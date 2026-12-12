import { StrictMode, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { api, type Session } from "./api";
import { Discovery, MyBookings } from "./events";
import { Admin } from "./admin";
import "./styles.css";

function AuthForm({ registration, onLogin }: { registration: boolean; onLogin: (session: Session) => void }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true); setMessage("");
    try {
      if (registration) {
        await api("/auth/register", { method: "POST", body });
        navigate("/login", { replace: true, state: { registered: true } });
      } else {
        const session = await api<Session>("/auth/login", { method: "POST", body });
        onLogin(session);
        navigate("/", { replace: true });
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Please try again.");
    } finally { setPending(false); }
  }

  return <main id="main" className="admission-grid">
    <section className="admission-heading" aria-labelledby="auth-title">
      <p className="section-label">Doorline accounts</p>
      <h1 id="auth-title">{registration ? "Create your account" : "Welcome back"}<span>.</span></h1>
    </section>
    <section className="form-panel">
      <form className="grid gap-5" onSubmit={submit}>
        {registration && <label>Full name<input name="name" autoComplete="name" required maxLength={120} /></label>}
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>Password<input name="password" type="password" autoComplete={registration ? "new-password" : "current-password"} required minLength={registration ? 12 : 1} /></label>
        {registration && <p className="hint">Use at least 12 characters.</p>}
        {message && <p role="alert" className="error">{message}</p>}
        <button className="primary" disabled={pending}>{pending ? "Please wait…" : registration ? "Create account" : "Sign in"}</button>
        <Link to={registration ? "/login" : "/register"}>{registration ? "Already registered? Sign in" : "Create an account"}</Link>
      </form>
    </section>
  </main>;
}

function initialSession(): Session | null {
  try { return JSON.parse(sessionStorage.getItem("doorline-session") ?? "null") as Session | null; }
  catch { return null; }
}

function App() {
  const [session, setSession] = useState(initialSession);
  function signIn(value: Session) { sessionStorage.setItem("doorline-session", JSON.stringify(value)); setSession(value); }
  function signOut() { sessionStorage.removeItem("doorline-session"); setSession(null); }

  return <BrowserRouter>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="masthead">
      <Link to="/" className="wordmark">doorline<span>.</span></Link>
      {session && <nav aria-label="Main"><Link to="/">Events</Link><Link to="/bookings">My bookings</Link>{session.user.role === "admin" && <Link to="/admin">Admin</Link>}<button onClick={signOut}>Sign out</button></nav>}
    </header>
    <Routes>
      <Route path="/" element={session ? <Discovery token={session.token} /> : <Navigate to="/login" replace />} />
      <Route path="/bookings" element={session ? <MyBookings token={session.token} /> : <Navigate to="/login" replace />} />
      <Route path="/admin" element={session?.user.role === "admin" ? <Admin token={session.token} /> : <Navigate to="/" replace />} />
      <Route path="/register" element={session ? <Navigate to="/" replace /> : <AuthForm key="register" registration onLogin={signIn} />} />
      <Route path="/login" element={session ? <Navigate to="/" replace /> : <AuthForm key="login" registration={false} onLogin={signIn} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </BrowserRouter>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);

