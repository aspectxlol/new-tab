import {
  getGoogleAuthToken,
  GoogleAuthError,
  removeGoogleAuthToken,
} from "./googleAuth.js";

const TASKS_API_URL = "https://tasks.googleapis.com/tasks/v1";
const TASK_CACHE_STALE_TIME_MS = 5 * 60 * 1000;
const MAX_TASK_LISTS = 20;
const MAX_TASKS_PER_LIST = 100;
const MAX_CONCURRENT_TASK_LISTS = 5;
const MAX_WIDGET_TASKS = 5;
let taskCache;

export class GoogleTasksApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "GoogleTasksApiError";
    this.status = status;
  }
}

export function getCachedGoogleTasks() {
  if (!taskCache) return null;
  return {
    data: taskCache.data,
    isStale: Date.now() - taskCache.cachedAt >= TASK_CACHE_STALE_TIME_MS,
  };
}

export function clearGoogleTasksCache() {
  taskCache = undefined;
}

function normalizeTaskLists(items) {
  if (!Array.isArray(items)) {
    throw new GoogleTasksApiError("Google Tasks returned an invalid response.");
  }

  const seenIds = new Set();
  return items
    .filter((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return false;
      if (typeof item.id !== "string" || !item.id.trim()) return false;
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    })
    .map((item) => ({
      id: item.id.trim(),
      title:
        typeof item.title === "string" && item.title.trim()
          ? item.title.trim().slice(0, 160)
          : item.id.trim(),
    }));
}

function normalizeTasks(items, taskList) {
  if (!Array.isArray(items)) {
    throw new GoogleTasksApiError("Google Tasks returned an invalid response.");
  }

  const seenIds = new Set();
  return items
    .filter((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return false;
      if (typeof item.id !== "string" || !item.id.trim()) return false;
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return (
        item.status !== "completed" &&
        item.deleted !== true &&
        item.hidden !== true
      );
    })
    .map((item) => {
      const due =
        typeof item.due === "string" && Number.isFinite(Date.parse(item.due))
          ? item.due.slice(0, 10)
          : null;
      const deadlineDate = item.deadline?.date;
      let deadline = null;
      if (
        deadlineDate &&
        Number.isInteger(deadlineDate.year) &&
        deadlineDate.year >= 1 &&
        Number.isInteger(deadlineDate.month) &&
        Number.isInteger(deadlineDate.day)
      ) {
        const date = new Date(0);
        date.setUTCHours(0, 0, 0, 0);
        date.setUTCFullYear(
          deadlineDate.year,
          deadlineDate.month - 1,
          deadlineDate.day,
        );
        if (
          date.getUTCFullYear() === deadlineDate.year &&
          date.getUTCMonth() === deadlineDate.month - 1 &&
          date.getUTCDate() === deadlineDate.day
        ) {
          deadline = [
            String(deadlineDate.year).padStart(4, "0"),
            String(deadlineDate.month).padStart(2, "0"),
            String(deadlineDate.day).padStart(2, "0"),
          ].join("-");
        }
      }

      return {
        id: item.id.trim(),
        taskListId: taskList.id,
        taskListTitle: taskList.title,
        title:
          typeof item.title === "string" && item.title.trim()
            ? item.title.trim().slice(0, 160)
            : "Untitled task",
        due,
        deadline,
      };
    });
}

async function requestJson(url, token, signal) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (!response.ok) {
    throw new GoogleTasksApiError(
      "Could not load Google Tasks.",
      response.status,
    );
  }

  const data = await response.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new GoogleTasksApiError("Google Tasks returned an invalid response.");
  }
  return data;
}

async function requestTaskLists(token, signal) {
  const taskLists = [];
  const seenPageTokens = new Set();
  let pageToken;

  do {
    const params = new URLSearchParams({ maxResults: "1000" });
    if (pageToken) params.set("pageToken", pageToken);
    const data = await requestJson(
      `${TASKS_API_URL}/users/@me/lists?${params}`,
      token,
      signal,
    );
    taskLists.push(
      ...normalizeTaskLists(data.items === undefined ? [] : data.items),
    );
    pageToken = data.nextPageToken;
    if (pageToken !== undefined) {
      if (
        typeof pageToken !== "string" ||
        !pageToken ||
        seenPageTokens.has(pageToken)
      ) {
        throw new GoogleTasksApiError(
          "Google Tasks returned an invalid response.",
        );
      }
      seenPageTokens.add(pageToken);
    }
  } while (pageToken);

  return taskLists;
}

async function requestTasks(token, taskList, signal) {
  const params = new URLSearchParams({
    maxResults: String(MAX_TASKS_PER_LIST),
    showCompleted: "false",
    showDeleted: "false",
    showHidden: "false",
  });
  const data = await requestJson(
    `${TASKS_API_URL}/lists/${encodeURIComponent(taskList.id)}/tasks?${params}`,
    token,
    signal,
  );
  return {
    tasks: normalizeTasks(
      data.items === undefined ? [] : data.items,
      taskList,
    ),
    hasMore: data.nextPageToken !== undefined,
  };
}

function compareTasks(left, right) {
  const leftDate = left.due ?? left.deadline;
  const rightDate = right.due ?? right.deadline;
  if (leftDate && rightDate) {
    return leftDate.localeCompare(rightDate) || left.title.localeCompare(right.title);
  }
  if (leftDate) return -1;
  if (rightDate) return 1;
  return left.title.localeCompare(right.title);
}

export async function loadGoogleTasks({
  interactive = false,
  forceRefresh = false,
  signal,
} = {}) {
  let token;
  try {
    token = await getGoogleAuthToken(interactive);
  } catch (error) {
    if (error instanceof GoogleAuthError) clearGoogleTasksCache();
    throw error;
  }

  const cached = getCachedGoogleTasks();
  if (!forceRefresh && cached && !cached.isStale) return cached.data;

  try {
    const taskLists = await requestTaskLists(token, signal);
    const visibleTaskLists = taskLists.slice(0, MAX_TASK_LISTS);
    const tasks = [];
    let hasMoreTasks = false;

    for (
      let index = 0;
      index < visibleTaskLists.length;
      index += MAX_CONCURRENT_TASK_LISTS
    ) {
      const batch = visibleTaskLists.slice(
        index,
        index + MAX_CONCURRENT_TASK_LISTS,
      );
      const results = await Promise.allSettled(
        batch.map((taskList) => requestTasks(token, taskList, signal)),
      );
      const failure = results.find((result) => result.status === "rejected");
      if (failure) throw failure.reason;

      for (const result of results) {
        tasks.push(...result.value.tasks);
        hasMoreTasks ||= result.value.hasMore;
      }
    }

    tasks.sort(compareTasks);
    const data = {
      tasks: tasks.slice(0, MAX_WIDGET_TASKS),
      hasMoreTaskLists: taskLists.length > MAX_TASK_LISTS,
      hasMoreTasks,
    };
    taskCache = { data, cachedAt: Date.now() };
    return data;
  } catch (error) {
    if (error instanceof GoogleTasksApiError && error.status === 401) {
      await removeGoogleAuthToken(token);
      clearGoogleTasksCache();
    }
    throw error;
  }
}
