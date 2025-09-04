import { projectId, publicAnonKey } from './supabase/info';

// Centralized API base to prevent URL typos
export const EDGE_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-b22094b6`;

// Helper to create fetch requests with timeout
export const fetchWithTimeout = (url: string, options: RequestInit = {}, timeoutMs = 15000): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  return fetch(url, {
    ...options,
    signal: controller.signal
  }).finally(() => {
    clearTimeout(timeoutId);
  });
};

// Common headers for API requests
export const getAuthHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${publicAnonKey}`
});