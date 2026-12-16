import { useEffect, useRef, useState } from "react";
import { askTutor, listConversations, readConversation } from "./api.js";

const promptLimit = 4000;
const persistentHistory = import.meta.env.VITE_PERSISTENT_HISTORY === "true";
const starterPrompts = [
  ["JavaScript", "Explain closures with a small example."],
  ["React", "Explain when to use React state versus props."],
  ["Interview prep", "Ask me a frontend interview question."],
];

function createChat() {
  return { id: crypto.randomUUID(), title: "New chat", messages: [], draft: "", loaded: true };
}

export default function App() {
  const [session, setSession] = useState(() => {
    const chat = createChat();
    return { activeId: chat.id, chats: new Map([[chat.id, chat]]) };
  });
  const [pending, setPending] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(persistentHistory);
  const [error, setError] = useState("");
  const transcript = useRef(null);
  const composer = useRef(null);
  const active = session.chats.get(session.activeId);
  const busy = Boolean(pending) || historyLoading;

  useEffect(() => {
    if (!persistentHistory) return;
    const controller = new AbortController();
    listConversations(controller.signal).then(records => {
      if (controller.signal.aborted) return;
      const saved = records.toReversed().map(({ id, title }) =>
        [id, { id, title, messages: [], draft: "", loaded: false }]);
      setSession(current => ({ ...current, chats: new Map([...saved, ...current.chats]) }));
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    }).finally(() => {
      if (!controller.signal.aborted) setHistoryLoading(false);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const element = transcript.current;
    element.scrollTop = element.scrollHeight;
  }, [active.id, active.messages, pending]);

  function updateChat(id, update) {
    setSession(current => ({
      ...current, chats: new Map(current.chats).set(id, update(current.chats.get(id))),
    }));
  }

  function newChat() {
    const chat = createChat();
    setSession(current => ({
      activeId: chat.id, chats: new Map(current.chats).set(chat.id, chat),
    }));
    setError("");
    composer.current.focus();
  }

  async function selectChat(id) {
    setSession(current => ({ ...current, activeId: id }));
    setError("");
    if (session.chats.get(id).loaded) return;

    setHistoryLoading(true);
    try {
      const messages = await readConversation(id);
      updateChat(id, chat => ({ ...chat, messages, loaded: true }));
    } catch (error) {
      setError(error.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  function setDraft(text) {
    updateChat(active.id, chat => ({ ...chat, draft: text }));
    setError("");
  }

  async function send(event) {
    event.preventDefault();
    const { id, draft } = active;
    const prompt = draft.trim();
    if (!prompt || busy || !active.loaded) return;

    setPending({ id, prompt });
    setError("");
    try {
      const reply = await askTutor(id, prompt);
      updateChat(id, chat => ({
        ...chat,
        title: chat.messages.length ? chat.title : prompt.replace(/\s+/g, " "),
        messages: [...chat.messages, { role: "user", text: prompt }, { role: "assistant", text: reply }],
        draft: "",
      }));
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar" aria-label="Conversations">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">&lt;/&gt;</span>
          <div><strong>StudyPilot</strong><span>Coding tutor</span></div>
        </div>
        <button className="new-chat" type="button" onClick={newChat} disabled={busy}>
          <span aria-hidden="true">+</span> New chat
        </button>
        <nav aria-label="Your chats">
          <h2>Your chats</h2>
          <ul className="chat-list">
            {Array.from(session.chats.values()).reverse().map(chat => (
              <li key={chat.id}>
                <button type="button" className="chat-item" aria-current={chat.id === active.id ? "true" : undefined}
                  disabled={busy} onClick={() => selectChat(chat.id)}>
                  {chat.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <p className="session-note">{persistentHistory
          ? "Successful conversations are saved by the tutor."
          : "Chats are cleared from this page when you refresh."}</p>
      </aside>

      <main className="chat">
        <header className="chat-header">
          <h1>{active.title}</h1>
        </header>

        <div className="transcript" ref={transcript} aria-label="Conversation transcript">
          {!active.messages.length && !busy && active.loaded && (
            <section className="welcome" aria-labelledby="welcome-title">
              <span className="welcome-icon" aria-hidden="true">&lt;/&gt;</span>
              <h2 id="welcome-title">What are you learning today?</h2>
              <p>Ask a coding question or start with one of these topics.</p>
              <div className="starters">
                {starterPrompts.map(([label, prompt]) => (
                  <button type="button" key={label} onClick={() => { setDraft(prompt); composer.current.focus(); }}>
                    {label} <span aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="messages">
            {historyLoading && <p className="loading" role="status">Loading conversations…</p>}
            {active.messages.map((message, index) => (
              <article className={`message message-${message.role}`} key={index}>
                <h2>{message.role === "user" ? "You" : "Coding tutor"}</h2>
                <p>{message.text}</p>
              </article>
            ))}
            {pending?.id === active.id && (
              <>
                <article className="message message-user"><h2>You</h2><p>{pending.prompt}</p></article>
                <p className="loading" role="status">Tutor is thinking…</p>
              </>
            )}
          </div>
        </div>

        <form className="composer" onSubmit={send}>
          {error && <p className="error" role="alert">{error}</p>}
          <label htmlFor="prompt">Your message</label>
          <div className="composer-field">
            <textarea ref={composer} id="prompt" value={active.draft} maxLength={promptLimit} rows={2}
              placeholder="Ask a coding question…" onChange={event => setDraft(event.target.value)}
              disabled={busy || !active.loaded} />
            <button className="send" type="submit" disabled={!active.draft.trim() || busy || !active.loaded}>
              {pending ? "Sending…" : "Send"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
