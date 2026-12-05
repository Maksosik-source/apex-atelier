import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Brand } from "../../components/studio";
import { listLeads } from "../../lib/server/database";
import { sessionCookie, validSession } from "../../lib/server/session";
import { AdminDashboard } from "./dashboard";
import { AdminLogin } from "./login";
import "./admin.css";

export const runtime = "nodejs";
export const metadata: Metadata = {
  title: "CRM ателье — APEX ATELIER",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const cookieStore = await cookies();
  const authenticated = validSession(cookieStore.get(sessionCookie)?.value);
  return (
    <main className="admin-shell">
      <header className="admin-header">
        <Link className="brand" href="/" aria-label="APEX ATELIER, на сайт"><Brand /></Link>
        <Link className="admin-site-link" href="/">Вернуться на сайт</Link>
      </header>
      {authenticated ? <AdminDashboard initialLeads={listLeads()} /> : <AdminLogin />}
    </main>
  );
}
