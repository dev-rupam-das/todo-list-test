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
