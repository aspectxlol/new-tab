import { useState } from "react";
import { isAllowedUrl } from "../settings";

export default function ShortcutDialog({ dialogRef, onAdd }) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");

  function resetForm() {
    setName("");
    setAddress("");
    setError("");
  }

  function close() {
    dialogRef.current?.close();
    resetForm();
  }

  function submit(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    const input = address.trim();
    let url;
    try {
      const candidate = /^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`;
      const parsed = new URL(candidate);
      if (!isAllowedUrl(parsed.href)) throw new Error("Unsupported address");
      url = parsed.href;
    } catch {
      setError("Enter a valid http or https address.");
      return;
    }
    if (!trimmedName) {
      setError("Give this shortcut a name.");
      return;
    }
    onAdd({ name: trimmedName, url });
    close();
  }

  return (
    <dialog
      className="link-dialog"
      ref={dialogRef}
      aria-labelledby="dialog-title"
      onClose={resetForm}
      onClick={(event) => event.target === dialogRef.current && close()}
    >
      <form onSubmit={submit}>
        <div className="dialog-heading">
          <div>
            <p className="dialog-kicker">A place you visit</p>
            <h2 id="dialog-title">Add a shortcut</h2>
          </div>
          <button className="dialog-close" type="button" aria-label="Close dialog" onClick={close}>×</button>
        </div>
        <label htmlFor="link-name">Name</label>
        <input
          id="link-name"
          value={name}
          maxLength={24}
          autoComplete="off"
          required
          onChange={(event) => setName(event.target.value)}
        />
        <label htmlFor="link-url">Website address</label>
        <input
          id="link-url"
          value={address}
          type="text"
          inputMode="url"
          placeholder="example.com"
          autoComplete="url"
          spellCheck="false"
          required
          onChange={(event) => setAddress(event.target.value)}
        />
        <p className="dialog-error" role="alert">{error}</p>
        <button className="dialog-submit" type="submit">Add to my places</button>
      </form>
    </dialog>
  );
}
