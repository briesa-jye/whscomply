"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/Icons";
import { Select } from "@/components/app/Select";
import { readEnquiry } from "@/lib/enquiry";

const field = "mt-1 w-full rounded-lg border border-line bg-bg px-3 py-3 text-ink focus:border-ink";
const label = "text-sm font-medium text-ink";
const optional = <span className="font-normal text-ink-soft">(optional)</span>;

export function EnquiryForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const problem = readEnquiry(data).error;
    if (problem) return setError(problem);
    setError("");
    setState("sending");
    const res = await fetch("/api/enquiry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).catch(() => null);
    if (res?.ok) return setState("sent");
    const reply = (await res?.json().catch(() => null)) as { message?: string } | null;
    setError(reply?.message ?? "That did not send. Check your connection and try again.");
    setState("idle");
  }

  if (state === "sent")
    return (
      <div role="status" className="rounded-3xl border border-line bg-surface p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-ink">
          <Icon name="check" className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-ink">Thanks, we have your enquiry</h2>
        <p className="mt-2 text-sm text-ink-soft">We will be in touch to talk through your business.</p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>
          Full name
          <input name="name" autoComplete="name" className={field} />
        </label>
        <label className={label}>
          Work email
          <input name="email" type="email" autoComplete="email" className={field} />
        </label>
        <label className={label}>
          Phone {optional}
          <input name="phone" type="tel" autoComplete="tel" className={field} />
        </label>
        <label className={label}>
          Company
          <input name="company" autoComplete="organization" className={field} />
        </label>
        <label className={label}>
          Your role {optional}
          <input name="role" autoComplete="organization-title" className={field} />
        </label>
        <label className={label}>
          State {optional}
          <Select name="state" defaultValue="" className={field}>
            <option value="">Select a state</option>
            {["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA", "More than one"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </label>
        <label className={label}>
          Live projects
          <Select name="projects" defaultValue="" className={field}>
            <option value="">Select a range</option>
            <option>16 to 30</option>
            <option>31 to 60</option>
            <option>More than 60</option>
            <option>15 or fewer</option>
          </Select>
        </label>
        <label className={label}>
          People on your sites {optional}
          <Select name="workers" defaultValue="" className={field}>
            <option value="">Select a range</option>
            <option>Under 100</option>
            <option>100 to 500</option>
            <option>500 to 2,000</option>
            <option>More than 2,000</option>
          </Select>
        </label>
        <label className={`${label} sm:col-span-2`}>
          Tell us about your business and what you need
          <textarea name="message" rows={5} className={field} />
        </label>
        {/* bots fill every field; people never see this one */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={state === "sending"}
        className="mt-6 w-full cursor-pointer rounded-full bg-ink px-6 py-3.5 font-semibold text-bg transition-colors duration-200 hover:bg-ink/85 disabled:opacity-70"
      >
        {state === "sending" ? "Sending" : "Send enquiry"}
      </button>
    </form>
  );
}
