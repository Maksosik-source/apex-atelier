"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { LockKeyhole } from "lucide-react";
import { requestJson } from "../../lib/client-json";

export function AdminLogin() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const locked = useRef(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const password = new FormData(event.currentTarget).get("password");
    if (!password) {
      setError("Введите пароль.");
      return;
    }
    setError("");
    locked.current = true;
    setPending(true);
    try {
      await requestJson("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      }, "Не удалось войти. Попробуйте ещё раз.");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Не удалось войти.");
      setPending(false);
      locked.current = false;
    }
  }

  return (
    <div className="admin-login">
      <span className="admin-login-icon"><LockKeyhole size={23} aria-hidden="true" /></span>
      <h1>Вход в CRM</h1>
      <p>Введите пароль администратора ателье.</p>
      <form onSubmit={signIn} noValidate>
        <label htmlFor="admin-password">Пароль</label>
        <input type="password" id="admin-password" name="password" autoComplete="current-password" required maxLength={256} />
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button className="button button-primary" type="submit" disabled={pending}>{pending ? "Входим…" : "Войти"}</button>
      </form>
    </div>
  );
}
