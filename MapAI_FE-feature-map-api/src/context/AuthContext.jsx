import { useState, useEffect, useCallback, useRef } from "react";
import { useMatch } from "react-router-dom";
import { OFFLINE_TOOLKIT_PATH } from "../features/offline-toolkit/config";
import { authApi } from "../services/authService";
import { userApi } from "../services/userService";
import { clearTokens, decodeToken } from "../services/api";
import { AuthContext } from "./authContext";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const openingToolkit = Boolean(useMatch(OFFLINE_TOOLKIT_PATH));
  const initialized = useRef(false);

  useEffect(() => {
    if (openingToolkit || initialized.current) return;

    const initAuth = async () => {
      if (initialized.current || (!navigator.onLine && localStorage.getItem("accessToken"))) return;
      initialized.current = true;
      const accessToken = localStorage.getItem("accessToken");
      if (accessToken) {
        try {
          const decoded = decodeToken(accessToken);
          if (decoded) {
            // Lấy thông tin cơ bản từ /auth/me khi khởi tạo
            const userData = await authApi.getMe({
              keepSessionOnFailure: true,
              signal: AbortSignal.timeout?.(15000),
            });
            const current = localStorage.getItem("accessToken");
            if (current && decodeToken(current)?.id === userData.id) setUser(userData);
          } else {
            clearTokens();
          }
        } catch (e) {
          console.error("Khởi tạo auth thất bại:", e);
          if ((e.status === 401 || e.status === 403) && localStorage.getItem("accessToken") === accessToken) {
            clearTokens();
          } else {
            initialized.current = false;
          }
        }
      }
      setIsLoading(false);
    };

    void initAuth();
    window.addEventListener("online", initAuth);
    window.addEventListener("focus", initAuth);
    const retry = window.setInterval(initAuth, 30_000);
    return () => {
      window.removeEventListener("online", initAuth);
      window.removeEventListener("focus", initAuth);
      window.clearInterval(retry);
    };
  }, [openingToolkit]);

  const login = useCallback(async (email, password) => {
    await authApi.login({ email, password });
    // Dùng /auth/me ngay sau khi login
    const userData = await authApi.getMe();
    console.log("BE User Data (login):", userData);
    setUser(userData);
    return userData;
  }, []);

  const register = useCallback(async (userData) => {
    return await authApi.register(userData);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setUser(null);
      clearTokens();
      // Xóa tất cả các dữ liệu khác nếu có
      sessionStorage.clear();
    }
  }, []);

  const googleLogin = useCallback(async (idToken) => {
    const data = await authApi.googleLogin(idToken);
    // Dùng /auth/me ngay sau khi google login
    const userData = await authApi.getMe();
    console.log("BE User Data (googleLogin):", userData);
    setUser(userData);
    return data;
  }, []);

  const forgotPassword = useCallback(async (email) => {
    return await authApi.forgotPassword(email);
  }, []);

  const resetPassword = useCallback(async (data) => {
    return await authApi.resetPassword(data);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      // /user/infor sẽ được gọi khi vào trang Profile để lấy chi tiết
      const userData = await userApi.getProfile();
      console.log("BE User Data (refreshUser):", userData);
      setUser(userData);
      return userData;
    } catch (e) {
      console.error("Cập nhật thông tin profile (/user/infor) thất bại:", e);
    }
  }, []);


  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        logout,
        googleLogin,
        forgotPassword,
        resetPassword,
        refreshUser,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
