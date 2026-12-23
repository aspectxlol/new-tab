import { useEffect, useState } from "react";
import {
  getGoogleAuthToken,
  getGoogleSetupIssue,
  GoogleAuthError,
} from "../googleAuth";
import {
  clearGoogleTasksCache,
  getCachedGoogleTasks,
  GoogleTasksApiError,
  loadGoogleTasks,
} from "../tasks";
import GoogleTaskList from "./GoogleTaskList";

function getErrorMessage(error) {
  if (error instanceof GoogleAuthError) {
    return "Google sign-in was cancelled or unavailable. Try connecting again.";
  }
  if (error instanceof GoogleTasksApiError && error.status === 403) {
    return "Google Tasks access was denied. Enable the Tasks API and approve read-only access.";
  }
  if (error instanceof GoogleTasksApiError && error.status === 401) {
    return "Google sign-in expired. Connect again to continue.";
  }
  if (error instanceof GoogleTasksApiError) {
    return "Couldn't load Google Tasks. Try again in a moment.";
  }
  return "Couldn't reach Google Tasks. Check your connection and try again.";
}

function getFailureStatus(error) {
  return error instanceof GoogleAuthError ||
    (error instanceof GoogleTasksApiError && error.status === 401)
    ? "disconnected"
    : "error";
}

function emptyTasksData() {
  return { tasks: [], hasMoreTaskLists: false, hasMoreTasks: false };
}

export default function TasksWidget({ authRevision, onAuthChange }) {
  const setupIssue = getGoogleSetupIssue();
  const [status, setStatus] = useState(() => {
    if (setupIssue === "configuration") return "setup";
    if (setupIssue === "extension") return "unavailable";
    return "checking";
  });
  const [data, setData] = useState(emptyTasksData);
  const [hasData, setHasData] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (setupIssue) return undefined;

    const cached = getCachedGoogleTasks();
    if (cached) {
      setData(cached.data);
      setHasData(true);
    } else {
      setData(emptyTasksData());
      setHasData(false);
    }
    setErrorMessage("");
    setStatus(cached && !cached.isStale ? "ready" : "loading");

    const controller = new AbortController();
    loadGoogleTasks({ signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setHasData(true);
        setStatus("ready");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (getFailureStatus(error) === "disconnected") {
          clearGoogleTasksCache();
          setData(emptyTasksData());
          setHasData(false);
          setStatus("disconnected");
          return;
        }
        setErrorMessage(getErrorMessage(error));
        setStatus("error");
      });
    return () => controller.abort();
  }, [authRevision, setupIssue]);

  async function refresh(interactive = false) {
    setStatus("loading");
    setErrorMessage("");
    try {
      const result = await loadGoogleTasks({
        interactive,
        forceRefresh: true,
      });
      setData(result);
      setHasData(true);
      setStatus("ready");
      if (interactive) onAuthChange();
    } catch (error) {
      if (getFailureStatus(error) === "disconnected") {
        clearGoogleTasksCache();
        setData(emptyTasksData());
        setHasData(false);
      }
      setErrorMessage(getErrorMessage(error));
      setStatus(getFailureStatus(error));
    }
  }

  async function connect() {
    setStatus("loading");
    setErrorMessage("");
    try {
      await getGoogleAuthToken(true);
      onAuthChange();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setStatus(getFailureStatus(error));
    }
  }

  const showData = hasData && ["loading", "ready", "error"].includes(status);

  return (
    <section className="tasks-section" aria-labelledby="tasks-heading">
      <div className="tasks-heading">
        <span className="tasks-mark" aria-hidden="true">
          <span />
        </span>
        <div>
          <h2 id="tasks-heading">Your tasks</h2>
          <p>Google Tasks</p>
        </div>
        <div className="calendar-actions">
          {["loading", "ready", "error"].includes(status) && (
            <button
              className="calendar-action"
              type="button"
              onClick={() => refresh()}
              disabled={status === "loading"}
            >
              Refresh
            </button>
          )}
          <a
            className="calendar-action external-action"
            href="https://tasks.google.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Tasks
            <span aria-hidden="true">↗</span>
            <span className="sr-only"> (opens in new tab)</span>
          </a>
        </div>
      </div>
      <div
        className="tasks-content"
        aria-live="polite"
        aria-busy={status === "loading" || status === "checking"}
      >
        {status === "setup" && (
          <p className="calendar-message">
            Add a Google OAuth client ID to enable Google Tasks. See “Enable
            Google Calendar and Tasks” in DEVELOPER_GUIDE.md.
          </p>
        )}
        {status === "unavailable" && (
          <p className="calendar-message">
            Load Elsewhere as a Chrome extension to connect Google Tasks.
          </p>
        )}
        {status === "checking" && (
          <p className="calendar-message" role="status">
            Checking Google Tasks connection…
          </p>
        )}
        {status === "disconnected" && (
          <div className="calendar-connect-row">
            <p className="calendar-message">
              {errorMessage || "Connect Google to see your tasks."}
            </p>
            <button
              className="calendar-connect"
              type="button"
              onClick={connect}
            >
              Connect Google Tasks
            </button>
          </div>
        )}
        {status === "loading" && !hasData && (
          <div
            className="tasks-skeleton"
            role="status"
            aria-label="Loading Google Tasks"
          >
            <span className="sr-only">Loading Google Tasks</span>
            {Array.from({ length: 3 }, (_, index) => (
              <div
                className="tasks-skeleton-row"
                key={index}
                aria-hidden="true"
              >
                <span className="tasks-skeleton-checkbox" />
                <span className="tasks-skeleton-details">
                  <span className="calendar-skeleton-line tasks-skeleton-title" />
                  <span className="calendar-skeleton-line tasks-skeleton-list" />
                </span>
                <span className="calendar-skeleton-line tasks-skeleton-due" />
              </div>
            ))}
          </div>
        )}
        {showData &&
          (data.tasks.length ? (
            <GoogleTaskList tasks={data.tasks} />
          ) : (
            <p className="calendar-message">
              No open tasks. You’re all caught up.
            </p>
          ))}
        {showData && (data.hasMoreTaskLists || data.hasMoreTasks) && (
          <p className="calendar-warning">
            Some task lists or tasks are not shown here. Open Google Tasks to
            see everything.
          </p>
        )}
        {status === "error" && (
          <div className="calendar-error" role="alert">
            <p>{errorMessage}</p>
            <div className="calendar-error-actions">
              <button
                className="calendar-action"
                type="button"
                onClick={() => refresh()}
              >
                Try again
              </button>
              <button
                className="calendar-action"
                type="button"
                onClick={() => refresh(true)}
              >
                Reconnect
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
