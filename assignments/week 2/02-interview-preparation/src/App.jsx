import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import { Profiles } from "./Profiles.jsx";
import { Practice } from "./Practice.jsx";
import { History } from "./History.jsx";

const pages = {
  profiles: "Profiles",
  practice: "Practice",
  history: "Feedback history",
};

function currentPage() {
  const hash = window.location.hash.slice(1);
  return Object.hasOwn(pages, hash) ? hash : "profiles";
}

export default function App() {
  const [page, setPage] = useState(currentPage);
  const [profiles, setProfiles] = useState(null);
  const [failure, setFailure] = useState("");
  const [reload, setReload] = useState(0);
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem("interview-profile") ?? "");

  useEffect(() => {
    const update = () => setPage(currentPage());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api("/profiles", { signal: controller.signal }).then(setProfiles).catch(error => {
      if (error.name !== "AbortError") setFailure(error.message);
    });
    return () => controller.abort();
  }, [reload]);

  const profile = profiles?.find(item => item._id === selectedId) ?? profiles?.[0];
  function choose(id) {
    setSelectedId(id);
    localStorage.setItem("interview-profile", id);
  }

  function openPractice(id) {
    choose(id);
    window.location.hash = "practice";
  }

  return (
    <div className="workspace">
      <a className="skip-link" href="#content" onClick={event => {
        event.preventDefault();
        document.getElementById("content")?.focus();
      }}>Skip to content</a>
      <aside className="sidebar">
        <a href="#profiles" className="brand">
          <span className="brand-symbol" aria-hidden="true">IP</span>
          <span>Interview Prep</span>
        </a>
        <nav aria-label="Workspace">
          {Object.entries(pages).map(([id, label]) => (
            <a key={id} href={`#${id}`} aria-current={page === id ? "page" : undefined}>{label}</a>
          ))}
        </nav>
      </aside>

      <main id="content" tabIndex={-1} className="content">
        <header className="page-heading">
          <h1>{pages[page]}</h1>
          {page === "profiles" && <p>Set a target role, experience level, and topics for your practice.</p>}
          {page !== "profiles" && profile && (
            <label className="profile-select">
              Interview profile
              <select value={profile._id} onChange={event => choose(event.target.value)}>
                {profiles.map(item => (
                  <option key={item._id} value={item._id}>{item.role} · {item.experienceLevel}</option>
                ))}
              </select>
            </label>
          )}
        </header>
        {failure && (
          <div className="callout error" role="alert">
            <p>{failure}</p>
            <button className="secondary" onClick={() => { setFailure(""); setReload(count => count + 1); }}>Retry</button>
          </div>
        )}
        {!profiles && !failure && <p role="status">Loading profiles…</p>}
        {profiles && page === "profiles" && (
          <Profiles
            profiles={profiles}
            onCreated={item => { setProfiles(current => [item, ...current]); choose(item._id); }}
            onPractice={openPractice}
          />
        )}
        {profiles?.length === 0 && page !== "profiles" && (
          <section className="panel">
            <p>Create an interview profile to get started.</p>
            <a className="button" href="#profiles">Create profile</a>
          </section>
        )}
        {profile && page === "practice" && <Practice key={profile._id} profile={profile} />}
        {profile && page === "history" && <History key={profile._id} profileId={profile._id} />}
      </main>
    </div>
  );
}
