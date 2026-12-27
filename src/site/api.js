/**
 * Browser API client + Hostaka account state for the Malines website.
 */
const TOKEN_KEY = 'malines.hostaka_token.v1';

export class ApiError extends Error {
  constructor(status, message, data = null) {
    super(message || 'حدث خطأ');
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

let token = '';
try {
  token = localStorage.getItem(TOKEN_KEY) || '';
} catch {
  token = '';
}

const state = {
  token,
  user: null,
  isAdmin: false,
  ready: false,
  error: '',
};

const listeners = new Set();

function emit() {
  for (const listener of listeners) {
    try {
      listener({ ...state });
    } catch (error) {
      console.error('[auth listener]', error);
    }
  }
}

export function getAuthState() {
  return { ...state };
}

export function onAuthChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getToken() {
  return state.token;
}

function setToken(next) {
  state.token = String(next || '');
  try {
    if (state.token) localStorage.setItem(TOKEN_KEY, state.token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore storage errors */
  }
}

function errorText(value, depth = 0) {
  if (!value || depth > 3) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = errorText(item, depth + 1);
      if (text) return text;
    }
    return '';
  }
  if (typeof value === 'object') {
    for (const key of ['error', 'message', 'detail', 'msg', 'description']) {
      const text = errorText(value[key], depth + 1);
      if (text) return text;
    }
  }
  return '';
}

export async function requestJson(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && state.token) headers.Authorization = `Bearer ${state.token}`;
  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.');
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message =
      errorText(data?.error) ||
      errorText(data?.message) ||
      errorText(data) ||
      (response.status === 404 ? 'العنصر المطلوب غير موجود' : `فشل الطلب (HTTP ${response.status})`);
    throw new ApiError(response.status, message, data);
  }
  return data;
}

export async function refreshAuth() {
  if (!state.token) {
    state.user = null;
    state.isAdmin = false;
    state.ready = true;
    state.error = '';
    emit();
    return getAuthState();
  }
  try {
    const data = await requestJson('/api/auth/me');
    state.user = data?.user || null;
    state.isAdmin = Boolean(data?.isAdmin);
    state.error = '';
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setToken('');
      state.user = null;
      state.isAdmin = false;
      state.error = '';
    } else {
      state.error = error?.message || 'تعذّر التحقق من الحساب';
    }
  } finally {
    state.ready = true;
    emit();
  }
  return getAuthState();
}

async function acceptSession(data) {
  if (!data || !data.token) throw new ApiError(502, 'لم تُرجع Hostaka جلسة صالحة');
  setToken(data.token);
  await refreshAuth();
  return getAuthState();
}

export const authApi = {
  async login(email, password) {
    const data = await requestJson('/api/hostaka/api/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    });
    if (data?.requires2FA) {
      return { requires2FA: true, pendingToken: data.pendingToken || '' };
    }
    await acceptSession(data);
    return { requires2FA: false };
  },

  async verify2FA(pendingToken, code) {
    const data = await requestJson('/api/hostaka/api/login/2fa-verify', {
      method: 'POST',
      auth: false,
      body: { pendingToken, code },
    });
    await acceptSession(data);
    return { ok: true };
  },

  async registerStart({ username, email, password }) {
    return requestJson('/api/hostaka/api/auth/register/start', {
      method: 'POST',
      auth: false,
      body: { username, email, password },
    });
  },

  async registerResend(email) {
    return requestJson('/api/hostaka/api/auth/register/resend', {
      method: 'POST',
      auth: false,
      body: { email },
    });
  },

  async registerVerify({ email, code }) {
    const data = await requestJson('/api/hostaka/api/auth/register/verify', {
      method: 'POST',
      auth: false,
      body: { email, code },
    });
    await acceptSession(data);
    return { ok: true };
  },

  async forgotPassword(email) {
    return requestJson('/api/hostaka/api/auth/password/forgot', {
      method: 'POST',
      auth: false,
      body: { email },
    });
  },

  async resetPasswordResend(email) {
    return requestJson('/api/hostaka/api/auth/password/resend', {
      method: 'POST',
      auth: false,
      body: { email },
    });
  },

  async resetPassword({ email, code, newPassword }) {
    const data = await requestJson('/api/hostaka/api/auth/password/reset', {
      method: 'POST',
      auth: false,
      body: { email, code, newPassword },
    });
    await acceptSession(data);
    return { ok: true };
  },

  async logout() {
    try {
      if (state.token) {
        await requestJson('/api/hostaka/api/logout', { method: 'POST', body: {} });
      }
    } catch {
      /* clearing the local session is what matters to the user */
    }
    setToken('');
    state.user = null;
    state.isAdmin = false;
    state.error = '';
    state.ready = true;
    emit();
  },
};

export async function lookupOwner(username) {
  return requestJson(`/api/admin/lookup-owner?username=${encodeURIComponent(username)}`);
}

export async function fetchPublicServers() {
  return requestJson('/api/servers', { auth: false });
}

export async function fetchPublicServer(id) {
  return requestJson(`/api/servers/${encodeURIComponent(id)}`, { auth: false });
}

export async function adminFetchServers() {
  return requestJson('/api/admin/servers');
}

export async function adminVerifyRepo(githubUrl) {
  return requestJson('/api/admin/verify-repo', {
    method: 'POST',
    body: { githubUrl },
  });
}

export async function adminCreateServer(payload) {
  return requestJson('/api/admin/servers', {
    method: 'POST',
    body: payload,
  });
}

export async function adminUpdateServer(id, payload) {
  return requestJson(`/api/admin/servers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function adminDeleteServer(id) {
  return requestJson(`/api/admin/servers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function adminVerifyServer(id) {
  return requestJson(`/api/admin/servers/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
    body: {},
  });
}

export async function adminCheckServer(id) {
  return requestJson(`/api/admin/servers/${encodeURIComponent(id)}/check`, {
    method: 'POST',
    body: {},
  });
}

export async function adminServerChecks(id) {
  return requestJson(`/api/admin/servers/${encodeURIComponent(id)}/checks`);
}

export async function adminEvents() {
  return requestJson('/api/admin/events');
}
