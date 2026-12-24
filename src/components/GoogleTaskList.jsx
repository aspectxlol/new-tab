function formatTaskDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isSameDay = (left, right) =>
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate();

  if (isSameDay(date, today)) return "Today";
  if (isSameDay(date, tomorrow)) return "Tomorrow";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);
}

export default function GoogleTaskList({ tasks }) {
  return (
    <ul className="google-tasks-list" aria-label="Open Google Tasks">
      {tasks.map((task) => (
        <li
          className="google-task"
          key={`${task.taskListId}:${task.id}`}
        >
          <span className="google-task-checkbox" aria-hidden="true" />
          <span className="google-task-details">
            <span>{task.title}</span>
            <small>{task.taskListTitle}</small>
          </span>
          {(task.due || task.deadline) && (
            <span className="google-task-dates">
              {task.due && (
                <time className="google-task-due" dateTime={task.due}>
                  Due {formatTaskDate(task.due)}
                </time>
              )}
              {task.deadline && (
                <time
                  className="google-task-deadline"
                  dateTime={task.deadline}
                >
                  Deadline {formatTaskDate(task.deadline)}
                </time>
              )}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
