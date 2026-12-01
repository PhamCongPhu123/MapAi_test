const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7028/api/v1';

/**
 * Hàm hỗ trợ lấy token từ localStorage
 */
const getTokens = () => {
  return {
    accessToken: localStorage.getItem('accessToken'),
    refreshToken: localStorage.getItem('refreshToken'),
    userId: localStorage.getItem('userId')
  };
};

/**
 * Lưu token vào localStorage
 */
export const saveTokens = (accessToken, refreshToken, userId) => {
  if (accessToken) localStorage.setItem('accessToken', accessToken);
  if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
  if (userId) localStorage.setItem('userId', userId);
};

/**
 * Xóa token khỏi localStorage
 */
export const clearTokens = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('userId');
  localStorage.removeItem('mapai_user');
};

/**
 * Giải mã JWT đơn giản (không cần thư viện) để lấy thông tin user/role
 */
export const decodeToken = (token) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));

    return JSON.parse(jsonPayload);
  } catch (e) {
    console.error("Lỗi giải mã token:", e);
    return null;
  }
};

export function localAccountId() {
  const token = localStorage.getItem('accessToken');
  const id = token && decodeToken(token)?.id;
  return typeof id === 'string' && id ? id : null;
}

let pendingRefresh;

function refreshSession({ userId, refreshToken }) {
  if (pendingRefresh?.userId === userId && pendingRefresh.refreshToken === refreshToken) {
    return pendingRefresh.task;
  }

  const task = fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken, userId }),
    signal: AbortSignal.timeout?.(15000),
  }).then(async (response) => {
    if (!response.ok) return { response };

    const tokens = await response.json();
    const current = getTokens();
    if (current.userId !== userId || current.refreshToken !== refreshToken) return {};

    saveTokens(tokens.accessToken, tokens.refreshToken, userId);
    return { accessToken: tokens.accessToken };
  }).finally(() => {
    if (pendingRefresh?.task === task) pendingRefresh = undefined;
  });

  pendingRefresh = { userId, refreshToken, task };
  return task;
}

/**
 * Hàm gọi API dùng chung (thay thế Axios interceptor)
 */
export const request = async (endpoint, options = {}) => {
  const { accessToken, refreshToken, userId } = getTokens();
  const { keepSessionOnFailure = false, ...fetchOptions } = options;

  // 1. Request Interceptor: Thêm Authorization Header
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Nếu headers['Content-Type'] là undefined, xóa nó để trình duyệt tự động thiết lập (quan trọng cho FormData)
  if (headers['Content-Type'] === undefined) {
    delete headers['Content-Type'];
  }

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const config = {
    ...fetchOptions,
    headers,
  };

  let response = await fetch(`${API_BASE_URL}${endpoint}`, config);

  // 2. Response Interceptor: Xử lý 401 Unauthorized và Refresh Token
  if (response.status === 401 && refreshToken && userId) {
    const session = getTokens();
    if (session.userId !== userId || !session.refreshToken) return response;

    try {
      const refreshed = session.accessToken !== accessToken
        ? { accessToken: session.accessToken }
        : await refreshSession(session);
      const current = getTokens();
      if (current.userId !== userId) return response;

      if (refreshed.accessToken && current.accessToken === refreshed.accessToken) {
        headers['Authorization'] = `Bearer ${refreshed.accessToken}`;
        response = await fetch(`${API_BASE_URL}${endpoint}`, { ...config, headers });
      } else if (!keepSessionOnFailure && current.refreshToken === session.refreshToken) {
        // Refresh thất bại -> Logout
        clearTokens();
        window.location.href = '/login';
      } else if (refreshed.response?.status >= 500 || refreshed.response?.status === 429) {
        return refreshed.response;
      }
    } catch (error) {
      if (keepSessionOnFailure) throw error;

      console.error("Lỗi khi refresh token:", error);
      const current = getTokens();
      if (current.userId === userId && current.refreshToken === session.refreshToken) {
        clearTokens();
        window.location.href = '/login';
      }
    }
  }

  return response;
};

export default API_BASE_URL;
