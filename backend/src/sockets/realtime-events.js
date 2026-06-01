export const REALTIME_EVENTS = {
  PERSONAL_CREATED: "personal-todo-created",
  PERSONAL_UPDATED: "personal-todo-updated",
  PERSONAL_DELETED: "personal-todo-deleted",
  GLOBAL_CREATED: "global-todo-created",
  GLOBAL_UPDATED: "global-todo-updated",
  GLOBAL_DELETED: "global-todo-deleted",
  TODOS_RESYNC_REQUIRED: "todos-resync-required",
};

export const REALTIME_ROOMS = {
  GLOBAL: "global-todos",
  ADMINS: "admins",
  user(userId) {
    return `user:${userId}`;
  },
};

export function getTodoRealtimeEventName(action, todoType) {
  const isGlobal = todoType === "global";

  if (action === "created") {
    return isGlobal
      ? REALTIME_EVENTS.GLOBAL_CREATED
      : REALTIME_EVENTS.PERSONAL_CREATED;
  }

  if (action === "updated") {
    return isGlobal
      ? REALTIME_EVENTS.GLOBAL_UPDATED
      : REALTIME_EVENTS.PERSONAL_UPDATED;
  }

  if (action === "deleted") {
    return isGlobal
      ? REALTIME_EVENTS.GLOBAL_DELETED
      : REALTIME_EVENTS.PERSONAL_DELETED;
  }

  throw new Error(`Unsupported realtime action: ${action}`);
}

export function getTodoRealtimeRooms(todo) {
  if (todo.type === "global") {
    return [REALTIME_ROOMS.GLOBAL];
  }

  const rooms = [];

  if (todo.ownerId) {
    rooms.push(REALTIME_ROOMS.user(todo.ownerId));
  }

  rooms.push(REALTIME_ROOMS.ADMINS);

  return rooms;
}
