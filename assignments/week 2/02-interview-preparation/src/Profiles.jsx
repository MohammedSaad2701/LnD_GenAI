import React, { useState } from "react";
import { api } from "./api.js";

export function Profiles({ profiles, onCreated, onPractice }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const topics = data.get("topics").split(/,|\n/).map(topic => topic.trim()).filter(Boolean);
    setError("");
    setNotice("");
    if (!topics.length) {
      setError("Enter at least one topic.");
      return;
    }
    setPending(true);
    try {
      const profile = await api("/profiles", {
        body: { role: data.get("role"), experienceLevel: data.get("experienceLevel"), topics },
      });
      onCreated(profile);
      form.reset();
      setNotice("Profile saved.");
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="profile-grid">
      <section className="panel">
        <h2>Create a profile</h2>
        <form className="stack" onSubmit={create}>
          <label>Target role
            <input name="role" placeholder="e.g. Frontend Developer" required maxLength={120} />
          </label>
          <label>Experience level
            <select name="experienceLevel" defaultValue="Intermediate">
              {["Beginner", "Intermediate", "Advanced"].map(level => <option key={level}>{level}</option>)}
            </select>
          </label>
          <div className="field">
            <label htmlFor="profile-topics">Topics</label>
            <textarea id="profile-topics" name="topics" aria-describedby="topics-help" rows={3}
              placeholder="e.g. JavaScript, React, Browser APIs" required />
            <span id="topics-help" className="field-help">Separate topics with commas or new lines.</span>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          <button className="button" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
        </form>
      </section>
      <section className="panel">
        <h2>Saved profiles <span className="count">{profiles.length}</span></h2>
        {!profiles.length && <p className="muted">Saved profiles will appear here.</p>}
        <ul className="profile-list">
          {profiles.map(profile => (
            <li key={profile._id}>
              <div className="profile-item">
                <div>
                  <h3>{profile.role}</h3>
                  <p className="muted">{profile.experienceLevel}</p>
                </div>
                <button className="secondary" aria-label={`Practise as ${profile.role}, ${profile.experienceLevel}`}
                  onClick={() => onPractice(profile._id)}>Practise</button>
              </div>
              <ul className="topics" aria-label="Topics">
                {profile.topics.map((topic, index) => <li key={index}>{topic}</li>)}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
