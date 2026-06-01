import { apiClient } from "./client.js";

export const userApi = {
  getUsers: (options = {}) =>
    apiClient("/users", { method: "GET", ...options }),

  createUser: (data) =>
    apiClient("/users", {
      method: "POST",
      body: data
    }),

  updateUser: (id, data) =>
    apiClient(`/users/${id}`, {
      method: "PUT",
      body: data
    }),

  deleteUser: (id) =>
    apiClient(`/users/${id}`, {
      method: "DELETE"
    })
};
