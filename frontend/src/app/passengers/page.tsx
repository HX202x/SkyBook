"use client";

import { useEffect, useState, type FormEvent } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import api from "@/lib/api";
import type { Passenger, PassengerCreateRequest } from "@/types";

const endpoint = "/api/v1/passengers";

function validateBirthDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Enter your date of birth as YYYY-MM-DD.";
  }

  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    return "Enter a valid calendar date.";
  }

  const now = new Date();
  const year = now.getFullYear();
  const earliest = `${year - 120}-01-01`;
  const today = [
    year,
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  if (value > today) return "Date of birth cannot be in the future.";
  if (value < earliest) return `Enter a date of birth in ${year - 120} or later.`;
  return "";
}

function PassengerProfiles() {
  const [profiles, setProfiles] = useState<Passenger[]>();
  const [editing, setEditing] = useState<Passenger>();
  const [formKey, setFormKey] = useState(0);
  const [error, setError] = useState("");
  const [birthDateError, setBirthDateError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get<Passenger[]>(endpoint, { authenticated: true, signal: controller.signal })
      .then(setProfiles)
      .catch((error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, []);

  function edit(profile?: Passenger) {
    setEditing(profile);
    setFormKey((key) => key + 1);
    setError("");
    setBirthDateError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const birthDate = String(fields.get("born_on")).trim();
    const dateError = validateBirthDate(birthDate);
    setBirthDateError(dateError);
    if (dateError) {
      event.currentTarget.querySelector<HTMLInputElement>('[name="born_on"]')?.focus();
      return;
    }

    const data: PassengerCreateRequest = {
      given_name: String(fields.get("given_name")).trim(),
      family_name: String(fields.get("family_name")).trim(),
      born_on: birthDate,
      email: String(fields.get("email")).trim() || null,
      phone_number: String(fields.get("phone_number")).trim() || null,
    };

    setBusy(true);
    setError("");
    try {
      const saved = editing
        ? await api.patch<Passenger>(`${endpoint}/${editing.id}`, data, { authenticated: true })
        : await api.post<Passenger>(endpoint, data, { authenticated: true });
      setProfiles((current) => editing
        ? current?.map((profile) => profile.id === saved.id ? saved : profile)
        : [saved, ...(current ?? [])]);
      edit();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save passenger.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(profile: Passenger) {
    if (!window.confirm(`Delete the profile for ${profile.given_name} ${profile.family_name}?`)) return;
    setBusy(true);
    setError("");
    try {
      await api.delete(`${endpoint}/${profile.id}`, { authenticated: true });
      setProfiles((current) => current?.filter((item) => item.id !== profile.id));
      if (editing?.id === profile.id) edit();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not delete passenger.");
    } finally {
      setBusy(false);
    }
  }

  const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2";
  return (
    <section className="container-custom max-w-4xl space-y-5 py-8">
      <h1 className="text-3xl font-bold">Passengers</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {!profiles && !error && <p role="status">Loading passengers��</p>}
      {profiles?.length === 0 && <p>No saved passengers yet.</p>}
      <ul className="space-y-2">
        {profiles?.map((profile) => (
          <li key={profile.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <p className="font-semibold">{profile.given_name} {profile.family_name}</p>
              <p className="text-sm text-slate-600">{profile.email ?? "Email missing"} �� {profile.phone_number ?? "Phone missing"}</p>
            </div>
            <div className="flex gap-4">
              <button type="button" disabled={busy} onClick={() => edit(profile)}>Edit</button>
              <button type="button" disabled={busy} onClick={() => void remove(profile)} className="text-red-700">Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {profiles && (
        <form key={formKey} onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold">{editing ? "Edit passenger" : "Add a passenger"}</h2>
          <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
            <label>Given name<input name="given_name" className={input} defaultValue={editing?.given_name} required maxLength={100} /></label>
            <label>Family name<input name="family_name" className={input} defaultValue={editing?.family_name} required maxLength={100} /></label>
            <div>
              <label htmlFor="passenger-birth-date">Date of birth</label>
              <input
                id="passenger-birth-date"
                name="born_on"
                className={input}
                placeholder="YYYY-MM-DD"
                defaultValue={editing?.born_on}
                aria-required="true"
                aria-invalid={Boolean(birthDateError)}
                aria-describedby={birthDateError ? "birth-date-format birth-date-error" : "birth-date-format"}
                onBlur={(event) => setBirthDateError(validateBirthDate(event.target.value.trim()))}
                onChange={(event) => {
                  if (birthDateError) setBirthDateError(validateBirthDate(event.target.value.trim()));
                }}
              />
              <p id="birth-date-format" className="mt-1 text-sm text-slate-600">Format YYYY-MM-DD, for example 1992-06-15.</p>
              {birthDateError && <p id="birth-date-error" role="alert" className="mt-1 text-sm text-red-700">{birthDateError}</p>}
            </div>
            <label>Email<input name="email" type="email" className={input} defaultValue={editing?.email ?? ""} /></label>
            <label>Phone<input name="phone_number" type="tel" className={input} defaultValue={editing?.phone_number ?? ""} placeholder="+491234567890" /></label>
          </fieldset>
          <p className="text-sm text-slate-600">Email and international phone number are required to reserve a flight.</p>
          <div className="flex gap-4">
            <button className="btn-primary" disabled={busy}>{busy ? "Working��" : "Save passenger"}</button>
            {editing && <button type="button" disabled={busy} onClick={() => edit()}>Cancel</button>}
          </div>
        </form>
      )}
    </section>
  );
}

export default function Page() {
  return <ProtectedRoute><PassengerProfiles /></ProtectedRoute>;
}
