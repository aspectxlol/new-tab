export const MONOGRAM_COLORS = [
  "#57786b",
  "#bb7557",
  "#687c9a",
  "#9b8052",
  "#657b75",
  "#8a6c85",
];

export default function Shortcut({ shortcut, index, editing, onRemove }) {
  const hostname = new URL(shortcut.url).hostname;
  return (
    <li className="shortcut">
      <a
        className="shortcut-link"
        href={shortcut.url}
        title={shortcut.url}
        aria-label={`${shortcut.name}, ${hostname}`}
      >
        <span
          className="shortcut-monogram"
          style={{ "--monogram": MONOGRAM_COLORS[index % MONOGRAM_COLORS.length] }}
          aria-hidden="true"
        >
          {shortcut.name.trim().charAt(0) || "?"}
        </span>
        <span>{shortcut.name}</span>
      </a>
      {editing && (
        <button
          className="remove-shortcut"
          type="button"
          aria-label={`Remove ${shortcut.name}`}
          onClick={onRemove}
        >
          ×
        </button>
      )}
    </li>
  );
}
