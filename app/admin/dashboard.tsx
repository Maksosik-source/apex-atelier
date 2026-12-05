"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowUpRight, LogOut, RefreshCw, Trash2 } from "lucide-react";
import { ApiError, requestJson } from "../../lib/client-json";
import { money, services, vehicleClasses } from "../../lib/catalog";
import { leadStatuses, type LeadStatus, type LeadSummary } from "../../lib/leads";

const date = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short", timeStyle: "short", timeZone: "Europe/Moscow",
});

export function AdminDashboard({ initialLeads }: { initialLeads: LeadSummary[] }) {
  const router = useRouter();
  const [leads, setLeads] = useState(initialLeads);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const locked = useRef(false);

  const active = leads.filter(({ status }) => status === "В работе").length;
  const total = leads.reduce((sum, lead) => sum + lead.totalPrice, 0);

  async function run(task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Не удалось выполнить действие.");
      if (failure instanceof ApiError && failure.status === 401) router.refresh();
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  function refresh() {
    return run(async () => {
      const result = await requestJson<{ leads: LeadSummary[] }>("/api/admin/leads", { cache: "no-store" }, "Не удалось загрузить заявки.");
      setLeads(result.leads);
      setNotice("Список заявок обновлён.");
    });
  }

  function changeStatus(id: number, status: LeadStatus) {
    return run(async () => {
      const result = await requestJson<{ id: number; status: LeadStatus }>(`/api/admin/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }, "Не удалось обновить статус заявки.");
      setLeads((current) => current.map((lead) => lead.id === result.id ? { ...lead, status: result.status } : lead));
      setNotice(`Статус заявки №${id} обновлён.`);
    });
  }

  function remove(id: number) {
    return run(async () => {
      await requestJson(`/api/admin/leads/${id}`, { method: "DELETE" }, "Не удалось удалить заявку.");
      setLeads((current) => current.filter((lead) => lead.id !== id));
      setConfirmId(null);
      setNotice(`Заявка №${id} удалена.`);
    });
  }

  function signOut() {
    return run(async () => {
      await requestJson("/api/admin/session", { method: "DELETE" }, "Не удалось выйти из CRM.");
      router.refresh();
    });
  }

  return (
    <>
      <div className="admin-heading">
        <div><p className="eyebrow">CRM ателье</p><h1>Заявки</h1></div>
        <div className="admin-toolbar">
          <button type="button" disabled={pending} onClick={refresh}><RefreshCw size={16} aria-hidden="true" /> Обновить</button>
          <button type="button" disabled={pending} onClick={signOut}><LogOut size={16} aria-hidden="true" /> Выйти</button>
        </div>
      </div>
      <dl className="admin-kpis">
        <div><dt>Всего заявок</dt><dd>{leads.length}</dd></div>
        <div><dt>В работе</dt><dd>{active}</dd></div>
        <div><dt>Общая сумма лидов (₽)</dt><dd>{money(total)}</dd></div>
      </dl>
      <div className="admin-feedback">
        {error ? <p className="admin-error" role="alert">{error}</p> : <p role="status">{notice}</p>}
      </div>
      {leads.length ? (
        <div className="admin-table-wrap" role="region" aria-label="Список заявок" tabIndex={0}>
          <table className="admin-table">
            <thead><tr>
              <th scope="col">Заявка</th><th scope="col">Клиент</th><th scope="col">Автомобиль</th>
              <th scope="col">Услуги</th><th scope="col">Сумма</th><th scope="col">Статус</th><th scope="col">Действия</th>
            </tr></thead>
            <tbody>{leads.map((lead) => (
              <tr key={lead.id}>
                <th scope="row">№{lead.id}<small>{date.format(lead.createdAt)} МСК</small></th>
                <td><strong>{lead.name}</strong><a className="admin-phone" href={`tel:${lead.phone}`}>{lead.phone} <ArrowUpRight size={13} aria-hidden="true" /></a></td>
                <td><strong>{lead.carModel}</strong><small>{vehicleClasses.find(({ id }) => id === lead.carClass)?.label}</small></td>
                <td><ul>{lead.services.map((id) => <li key={id}>{services[id].label}</li>)}</ul></td>
                <td className="admin-amount">{money(lead.totalPrice)}</td>
                <td>
                  <select aria-label={`Статус заявки №${lead.id}`} value={lead.status} disabled={pending}
                    onChange={(event) => void changeStatus(lead.id, event.target.value as LeadStatus)}>
                    {leadStatuses.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </td>
                <td>
                  {confirmId === lead.id ? (
                    <div className="admin-delete-confirm">
                      <span>Удалить заявку №{lead.id}?</span>
                      <button type="button" className="admin-danger" disabled={pending} onClick={() => void remove(lead.id)}>Удалить</button>
                      <button type="button" disabled={pending} onClick={() => setConfirmId(null)}>Отмена</button>
                    </div>
                  ) : (
                    <button type="button" className="admin-delete" title="Удалить тестовую заявку" aria-label={`Удалить заявку №${lead.id}`}
                      disabled={pending} onClick={() => setConfirmId(lead.id)}><Trash2 size={17} aria-hidden="true" /></button>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <div className="admin-empty"><h2>Заявок пока нет</h2><p>Новые записи появятся здесь после отправки формы на сайте.</p></div>}
    </>
  );
}
