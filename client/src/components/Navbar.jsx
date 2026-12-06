import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { accessToken, user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);
  const handleLogout = () => {
    logout();
    closeMenu();
    navigate('/login');
  };

  return (
    <nav className="modern-navbar">
      <Link to="/" className="modern-logo" onClick={closeMenu}>
        <span className="modern-logo-mark">A</span>
        <span>Đấu Giá Đồ Cũ</span>
      </Link>

      <button
        type="button"
        className="modern-menu-toggle"
        onClick={() => setMenuOpen((open) => !open)}
        aria-label="Mở menu"
        aria-expanded={menuOpen}
      >
        <span />
        <span />
        <span />
      </button>

      <div className={`modern-nav-links ${menuOpen ? 'open' : ''}`}>
        <NavLink to="/" end onClick={closeMenu}>Trang chủ</NavLink>
        {!accessToken ? (
          <>
            <NavLink to="/login" onClick={closeMenu}>Đăng nhập</NavLink>
            <Link to="/register" className="modern-nav-primary" onClick={closeMenu}>Đăng ký</Link>
          </>
        ) : (
          <>
            <NavLink to="/create-product" onClick={closeMenu}>Đăng bán</NavLink>
            <NavLink to="/dashboard" onClick={closeMenu}>Tài khoản</NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin" className="modern-admin-link" onClick={closeMenu}>Quản trị</NavLink>
            )}
            <button type="button" className="modern-user" onClick={handleLogout} title="Đăng xuất">
              <span>{user?.fullName?.charAt(0)?.toUpperCase() || 'U'}</span>
              <small>Đăng xuất</small>
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
