import API_BASE_URL, { request, saveTokens, clearTokens, decodeToken } from './api';

const authMessages = {
  'Invalid credentials': 'Email hoặc mật khẩu không đúng.',
  'Account not active': 'Tài khoản chưa được kích hoạt.',
  'Email already exists': 'Email này đã được đăng ký.',
  'User not found': 'Không tìm thấy tài khoản.',
  'Verification token expired': 'Liên kết xác thực đã hết hạn.',
  'Invalid verification token': 'Liên kết xác thực không hợp lệ.',
  'Reset token expired': 'Liên kết đặt lại mật khẩu đã hết hạn.',
  'Invalid reset token': 'Liên kết đặt lại mật khẩu không hợp lệ.',
};

async function authFailure(response, fallback) {
  const body = await response.json().catch(() => null);
  return new Error(authMessages[body?.message] || fallback);
}

/**
 * API Auth
 */
export const authApi = {
  login: async (credentials) => {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    
    if (!response.ok) {
      throw await authFailure(response, 'Đăng nhập thất bại');
    }
    
    const data = await response.json();
    const decoded = decodeToken(data.accessToken);
    const userId = decoded?.sub || decoded?.id || 'unknown'; 
    
    saveTokens(data.accessToken, data.refreshToken, userId);
    return { ...data, userId, decoded };
  },

  getMe: async (options) => {
    const response = await request('/auth/me', options);
    if (!response.ok) {
      const error = new Error('Không thể lấy thông tin người dùng');
      error.status = response.status;
      throw error;
    }
    return await response.json();
  },

  register: async (userData) => {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });

    if (!response.ok) {
      throw await authFailure(response, 'Đăng ký thất bại');
    }

    return await response.json();
  },

  logout: async () => {
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      clearTokens();
    }
  },

  forgotPassword: async (email) => {
    const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    if (!response.ok) throw new Error('Yêu cầu thất bại');
    return response;
  },

  verifyEmail: async (userId, token) => {
    const response = await fetch(`${API_BASE_URL}/auth/verify-email?userId=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!response.ok) {
      throw await authFailure(response, 'Xác thực email thất bại');
    }
    return response;
  },

  googleLogin: async (idToken) => {
    const response = await fetch(`${API_BASE_URL}/auth/google-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    });

    if (!response.ok) {
      throw await authFailure(response, 'Đăng nhập Google thất bại');
    }

    const data = await response.json();
    const decoded = decodeToken(data.accessToken);
    const userId = decoded?.sub || decoded?.id || 'unknown';
    
    saveTokens(data.accessToken, data.refreshToken, userId);
    return { ...data, userId, decoded };
  },

  resetPassword: async (data) => {
    const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!response.ok) {
      throw await authFailure(response, 'Đặt lại mật khẩu thất bại');
    }
    return response;
  }
};
