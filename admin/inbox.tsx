import { useEffect, useState } from "react";
import type { Message } from "../shared/contact";
import { api } from "./api";

const formatDate = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export const countUnread = (messages: Message[]) => messages.filter((message) => !message.readAt).length;

/** Messages from the site's contact form, newest first. They delete themselves after 180 days. */
export function Inbox({ onUnreadChange }: { onUnreadChange: (unread: number) => void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    const show = (next: Message[]) => {
      setMessages(next);
      onUnreadChange(countUnread(next));
    };
    api
      .messages()
      .then(show)
      .catch((error: Error) => setFailure(error.message));
  }, [onUnreadChange]);

  const run = async (action: () => Promise<unknown>, next: Message[]) => {
    try {
      await action();
      setFailure(null);
      setMessages(next);
      onUnreadChange(countUnread(next));
    } catch (error) {
      setFailure((error as Error).message);
    }
  };

  const setRead = (target: Message, read: boolean) =>
    run(
      () => api.markMessage(target.id, read),
      messages!.map((message) => (message.id === target.id ? { ...message, readAt: read ? new Date().toISOString() : null } : message)),
    );

  const remove = (target: Message) => {
    if (!confirm(`Delete the message from ${target.name}? This can't be undone.`)) return;
    return run(
      () => api.deleteMessage(target.id),
      messages!.filter((message) => message.id !== target.id),
    );
  };

  if (!messages) return <p className={failure ? "notice error" : "notice"}>{failure ?? "Loading…"}</p>;

  return (
    <>
      {failure && (
        <p className="inbox-error" role="alert">
          {failure}
        </p>
      )}
      {messages.length === 0 && <p className="hint">No messages yet. What people send through the contact form shows up here.</p>}
      <ul className="inbox">
        {messages.map((message) => (
          <li key={message.id} className={message.readAt ? undefined : "unread"}>
            <header>
              <strong>{message.name}</strong>
              <a href={`mailto:${message.email}`}>{message.email}</a>
              <time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
            </header>
            <p>{message.message}</p>
            <div className="inbox-actions">
              <a href={`mailto:${message.email}?subject=${encodeURIComponent("Re: your message")}`}>
                Reply by email
              </a>
              <button type="button" className="quiet" onClick={() => setRead(message, !message.readAt)}>
                {message.readAt ? "Mark as unread" : "Mark as read"}
              </button>
              <button type="button" className="quiet danger" onClick={() => remove(message)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
