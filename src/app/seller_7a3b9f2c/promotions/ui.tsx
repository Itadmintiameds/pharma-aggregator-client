"use client";

import { ReactNode, useCallback, useEffect, useState } from "react";

export const btn = "rounded-lg border border-primary-800 px-3 py-1.5 text-xs font-semibold text-primary-800 hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-40";
export const btnPrimary = "rounded-lg bg-primary-800 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40";
export const btnDanger = "rounded-lg border border-red-600 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40";
export const input = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";

/** Loads data for a panel; `reload` after a change. `load` is re-run when `key` changes. */
export function useLoad<T>(load: () => Promise<T>, key: string = "") {
  const [state, setState] = useState<{ data: T | null; error: string; key: string }>({ data: null, error: "", key });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => !cancelled && setState({ data, error: "", key }))
      .catch((e: Error) => !cancelled && setState({ data: null, error: e.message, key }));
    return () => {
      cancelled = true;
    };
    // `load` is usually an inline function; `key` says when its inputs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data: state.key === key ? state.data : null, error: state.key === key ? state.error : "", reload };
}

export function Panel({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function PageTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
      <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>
    </div>
  );
}

export function Status({ value }: { value: string }) {
  const tone = /^(LIVE|ACTIVE|APPROVED|PAID)$/.test(value)
    ? "bg-green-100 text-green-800"
    : /PENDING|AWAITING|UPCOMING/.test(value)
      ? "bg-amber-100 text-amber-800"
      : /REJECTED|CANCELLED|EXPIRED|REVOKED/.test(value)
        ? "bg-red-100 text-red-700"
        : "bg-gray-100 text-gray-700";
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{value.replace(/_/g, " ")}</span>;
}

export function Table({ head, rows, error, empty = "Nothing to show yet.", sort, onSort }: {
  head: string[];
  /** With onSort, clicking a heading sorts by that column; blank headings are not sortable. */
  sort?: { column: number; ascending: boolean } | null;
  onSort?: (column: number) => void;
  /** null while loading. */
  rows: ReactNode[][] | null;
  error?: string;
  empty?: string;
}) {
  if (error) return <p className="py-4 text-sm text-red-700">{error}</p>;
  if (!rows) return <p className="py-4 text-sm text-gray-500">Loading...</p>;
  if (rows.length === 0) return <p className="py-4 text-sm text-gray-500">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-xs text-gray-500">
            {head.map((h, i) => (
              <th
                key={h}
                className="px-2 py-2 font-semibold"
                aria-sort={sort?.column === i ? (sort.ascending ? "ascending" : "descending") : undefined}
              >
                {onSort && h ? (
                  <button type="button" className="flex items-center gap-1 font-semibold hover:text-primary-800" onClick={() => onSort(i)}>
                    {h}
                    <span aria-hidden className={sort?.column === i ? "text-primary-800" : "text-gray-300"}>
                      {sort?.column === i ? (sort.ascending ? "▲" : "▼") : "↕"}
                    </span>
                  </button>
                ) : (
                  h
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="border-b border-gray-100 align-top">
              {cells.map((cell, j) => (
                <td key={j} className="px-2 py-2">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages < 2) return null;
  return (
    <div className="mt-3 flex items-center justify-end gap-2 text-sm text-gray-600">
      <button type="button" className={btn} disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
      Page {page + 1} of {totalPages}
      <button type="button" className={btn} disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

export interface Field {
  name: string;
  label: string;
  type?: "number" | "text" | "url" | "date" | "checkbox" | "textarea" | "select";
  options?: { value: string; label: string }[];
  required?: boolean;
  step?: string;
  hint?: string;
  placeholder?: string;
  maxLength?: number;
}

export type Values = Record<string, unknown>;

/** A form built from a field list. Blank optional fields are sent as null; numbers are sent as numbers. */
export function Form({ fields, initial, submitLabel, onSubmit, onCancel, columns = 3 }: {
  fields: Field[];
  initial?: Values;
  submitLabel: string;
  onSubmit: (values: Values) => Promise<unknown>;
  onCancel?: () => void;
  /** Fields per row on wide screens. */
  columns?: 2 | 3;
}) {
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(fields.map((f) => [f.name, initial?.[f.name] ?? (f.type === "checkbox" ? false : "")]))
  );
  const [busy, setBusy] = useState(false);
  const set = (name: string, value: unknown) => setValues((v) => ({ ...v, [name]: value }));

  return (
    <form
      className={`grid gap-x-4 gap-y-3 sm:grid-cols-2 ${columns === 3 ? "lg:grid-cols-3" : ""}`}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const body = Object.fromEntries(
          fields.map((f) => {
            const value = values[f.name];
            if (f.type === "checkbox") return [f.name, Boolean(value)];
            if (value === "") return [f.name, null];
            return [f.name, f.type === "number" ? Number(value) : value];
          })
        );
        setBusy(true);
        await onSubmit(body);
        setBusy(false);
        if (!initial) {
          form.reset();
          setValues(Object.fromEntries(fields.map((f) => [f.name, f.type === "checkbox" ? false : ""])));
        }
      }}
    >
      {fields.map((f) => {
        const value = values[f.name];
        const common = { id: f.name, required: f.required, className: input };
        if (f.type === "checkbox") {
          return (
            <label key={f.name} className="flex items-center gap-2 self-end py-2 text-sm font-medium text-gray-700">
              <input type="checkbox" checked={Boolean(value)} onChange={(e) => set(f.name, e.target.checked)} />
              {f.label}
            </label>
          );
        }
        return (
          <label key={f.name} className="text-xs font-semibold text-gray-600">
            {f.label}
            {f.required && <span className="text-red-600"> *</span>}
            <div className="mt-1 font-normal">
              {f.type === "select" ? (
                <select {...common} value={String(value)} onChange={(e) => set(f.name, e.target.value)}>
                  <option value="">Select...</option>
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <textarea {...common} rows={2} value={String(value)} onChange={(e) => set(f.name, e.target.value)} />
              ) : (
                <input
                  {...common}
                  type={f.type ?? "text"}
                  step={f.step}
                  placeholder={f.placeholder}
                  maxLength={f.maxLength}
                  min={f.type === "number" ? 0 : undefined}
                  value={String(value)}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              )}
            </div>
            {f.hint && <span className="mt-0.5 block text-[11px] font-normal text-gray-400">{f.hint}</span>}
          </label>
        );
      })}
      <div className={`flex items-end gap-2 sm:col-span-2 ${columns === 3 ? "lg:col-span-3" : "justify-end border-t border-gray-100 pt-3"}`}>
        <button type="submit" className={btnPrimary} disabled={busy}>{submitLabel}</button>
        {onCancel && <button type="button" className={btn} onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export const money = (v: number | null | undefined) => (v == null ? "-" : `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`);
export const when = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "-";
