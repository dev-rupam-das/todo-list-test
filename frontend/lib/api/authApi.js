import { apiClient } from "./client.js";

export const authApi = {
  login: (username, password) => 
    apiClient("/auth/login", {
      method: "POST",
      body: { username, password }
    }),
    
  logout: () => 
    apiClient("/auth/logout", {
      method: "POST"
    }),

  getMe: (options = {}) => 
    apiClient("/auth/me", {
      method: "GET",
      ...options
    }),

  getSocketToken: () => 
    apiClient("/auth/socket-token", {
      method: "POST"
    })
};
