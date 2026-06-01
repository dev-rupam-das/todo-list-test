export function isTodoVisible(todo, { scope, filter, search, user }) {
  if (!todo) {
    return false;
  }

  if (user.role === "admin") {
    if (scope === "personal" && todo.type !== "personal") {
      return false;
    }

    if (scope === "global" && todo.type !== "global") {
      return false;
    }
  } else {
    if (scope === "global") {
      if (todo.type !== "global") {
        return false;
      }
    } else if (todo.type !== "personal" || todo.ownerId !== user.id) {
      return false;
    }
  }

  if (filter === "active" && todo.completed) {
    return false;
  }

  if (filter === "completed" && !todo.completed) {
    return false;
  }

  const term = search.trim().toLowerCase();

  if (!term) {
    return true;
  }

  return `${todo.title} ${todo.description || ""}`.toLowerCase().includes(term);
}

export function upsertTodo(currentTodos, incomingTodo, visibilityOptions) {
  const nextTodos = currentTodos.filter((todo) => todo._id !== incomingTodo._id);

  if (!isTodoVisible(incomingTodo, visibilityOptions)) {
    return nextTodos;
  }

  nextTodos.unshift(incomingTodo);

  return nextTodos.sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );
}

export function removeTodo(currentTodos, todoId) {
  return currentTodos.filter((todo) => todo._id !== todoId);
}
