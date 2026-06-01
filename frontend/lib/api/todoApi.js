import { apiClient } from "./client.js";

export const todoApi = {
  getTodos: (params = new URLSearchParams(), options = {}) => {
    const queryString = params.toString() ? `?${params.toString()}` : "";
    return apiClient(`/todos${queryString}`, { method: "GET", ...options });
  },

  createTodo: (data) =>
    apiClient("/todos", {
      method: "POST",
      body: data
    }),

  updateTodo: (id, data) =>
    apiClient(`/todos/${id}`, {
      method: "PUT",
      body: data
    }),

  deleteTodo: (id) =>
    apiClient(`/todos/${id}`, {
      method: "DELETE"
    })
};
