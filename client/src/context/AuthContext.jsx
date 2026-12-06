import { createContext, useState, useEffect, useContext } from 'react';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(() => {
    const savedAccessToken = localStorage.getItem('accessToken');
    const legacyToken = localStorage.getItem('token');
    if (savedAccessToken) {
      localStorage.removeItem('token');
      return savedAccessToken;
    }
    if (!legacyToken) return null;

    localStorage.setItem('accessToken', legacyToken);
    localStorage.removeItem('token');
    return legacyToken;
  });
  const [loading, setLoading] = useState(true);

  // Tự động khôi phục trạng thái đăng nhập từ localStorage khi tải lại trang
  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser && accessToken) {
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, [accessToken]);

  // Hàm gọi khi Đăng nhập hoặc Đăng ký thành công
  const loginSuccess = (userData, jwtAccessToken) => {
    localStorage.setItem('accessToken', jwtAccessToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setAccessToken(jwtAccessToken);
    setUser(userData);
  };

  // Hàm gọi khi người dùng cập nhật thông tin cá nhân
  const updateUserContext = (updatedUserData) => {
    localStorage.setItem('user', JSON.stringify(updatedUserData));
    setUser(updatedUserData);
  };

  // Hàm gọi khi Đăng xuất
  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setAccessToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        loading,
        isAuthenticated: !!accessToken,
        loginSuccess,
        updateUserContext,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Hook tùy chỉnh để truy cập access token và thông tin user
export const useAuth = () => useContext(AuthContext);

