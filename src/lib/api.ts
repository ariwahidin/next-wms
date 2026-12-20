import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import eventBus from "@/utils/eventBus";
import router from "next/router";
import { store } from "@/store";
import { logout, setUser } from "@/store/userSlice";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL as string;
const api = axios.create({ baseURL: API_BASE_URL, withCredentials: true });
let refreshInFlight: Promise<string | null> | null = null;

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = store.getState().user.token;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use((res) => res, async (error: AxiosError<any>) => {
  const original = error.config as (InternalAxiosRequestConfig & { _authRetried?: boolean }) | undefined;
  const url = original?.url ?? "";
  const isAuthEndpoint = /\/auth\/(login|refresh|logout|login\/confirm|login\/sessions)/.test(url);
  const isLoginEndpoint = /\/auth\/login(?:\/|$)/.test(url);
  const isPasswordRecoveryEndpoint = /\/auth\/password\/(forgot|reset)(?:\/|$)/.test(url);

  if (error.response?.status === 401 && original && !original._authRetried && !isAuthEndpoint && !isPasswordRecoveryEndpoint && typeof window !== "undefined") {
    original._authRetried = true;
    if (!refreshInFlight) {
      refreshInFlight = axios.post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true })
        .then(({ data }) => {
          const user = data.user;
          if (!data.success || !data.x_token || !user) return null;
          store.dispatch(setUser({
            name: user.name, email: user.email, base_url: user.base_url,
            token: data.x_token, unit: user.unit, menus: data.menus ?? [],
            roles: user.roles ?? [], permissions: data.permissions ?? [],
          }));
          return data.x_token as string;
        })
        .catch(() => null)
        .finally(() => { refreshInFlight = null; });
    }
    const token = await refreshInFlight;
    if (token) {
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    }
    store.dispatch(logout());
    if (!window.location.pathname.startsWith("/auth/login")) router.replace("/auth/login");
  }

  // Auth recovery pages own their feedback. Keep their errors out of the
  // application-wide toast and do not trigger refresh/redirect behavior.
  if (isPasswordRecoveryEndpoint) {
    return Promise.resolve({
      success: false,
      data: error.response?.data || {},
      error: true,
      message: error.response?.data?.message || "We could not process your request. Please try again.",
    });
  }

  const conflictId = error.response?.data?.cid ?? error.response?.data?.conflict_id;
  if (error.response?.status === 409 && isLoginEndpoint && conflictId) {
    router.push(`/auth/conflict?cid=${conflictId}`);
    return Promise.resolve({ success: false, data: {}, error: true, message: error.response.data?.message || "Session conflict" });
  }
  if (!error.response?.data?.tms_errors) {
    eventBus.emit("showAlert", {
      title: "Error!",
      description: error.response?.data?.error || error.response?.data?.message || error.message || "Something went wrong with the request",
      type: "error",
    });
  }
  return Promise.resolve({
    success: false, data: error.response?.data || {}, error: true,
    errors: error.response?.data?.errors || null,
    validation_errors: error.response?.data?.validation_errors || null,
    message: error.response?.data?.message || "Something went wrong",
  });
});

export default api;
