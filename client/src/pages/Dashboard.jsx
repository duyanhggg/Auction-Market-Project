import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../lib/api';

export default function Dashboard() {
  const { user, accessToken, updateUserContext, logout } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: user?.fullName || '',
    username: user?.username || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken) return;
    const loadDashboard = async () => {
      try {
        setLoading(true);
        const response = await fetch(`${API_URL}/dashboard`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Không thể tải dữ liệu cá nhân');
        setDashboard(data.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, [accessToken]);

  const handleUpdate = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    try {
      const response = await fetch(`${API_URL}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          ...formData,
          username: formData.username.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Cập nhật thất bại');
      updateUserContext(data.user);
      setMessage('Cập nhật hồ sơ thành công');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản này?')) return;
    try {
      const response = await fetch(`${API_URL}/auth/profile`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error('Không thể xóa tài khoản');
      logout();
      navigate('/login');
    } catch (err) {
      setError(err.message);
    }
  };

  const stats = dashboard?.stats || { totalSelling: 0, totalParticipated: 0, totalWon: 0 };

  return (
    <div className="dashboard-page">
      <header className="dashboard-heading">
        <div>
          <span>Tài khoản của tôi</span>
          <h1>Xin chào, {user?.fullName || 'thành viên'}</h1>
        </div>
        <span className="dashboard-role">{user?.role}</span>
      </header>

      {message && <div className="admin-alert admin-alert-success">{message}</div>}
      {error && <div className="admin-alert admin-alert-error">{error}</div>}

      <section className="dashboard-stats">
        <article><strong>{stats.totalSelling}</strong><span>Sản phẩm đã đăng</span></article>
        <article><strong>{stats.totalParticipated}</strong><span>Phiên đã tham gia</span></article>
        <article><strong>{stats.totalWon}</strong><span>Phiên đã thắng</span></article>
      </section>

      <div className="dashboard-grid">
        <section className="dashboard-panel">
          <h2>Thông tin tài khoản</h2>
          <form onSubmit={handleUpdate} className="dashboard-form">
            <div className="form-field">
              <label>Email</label>
              <input type="email" value={user?.email || ''} disabled />
            </div>
            <div className="form-field">
              <label htmlFor="username">Tên đăng nhập</label>
              <input
                id="username"
                value={formData.username}
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9_]+"
                title="Chỉ dùng chữ cái, số và dấu gạch dưới"
                onChange={(event) => setFormData({ ...formData, username: event.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="fullName">Họ và tên</label>
              <input id="fullName" value={formData.fullName} onChange={(event) => setFormData({ ...formData, fullName: event.target.value })} required />
            </div>
            <div className="form-field">
              <label htmlFor="phone">Số điện thoại</label>
              <input id="phone" value={formData.phone} onChange={(event) => setFormData({ ...formData, phone: event.target.value })} />
            </div>
            <div className="form-field">
              <label htmlFor="address">Địa chỉ giao nhận</label>
              <input id="address" value={formData.address} onChange={(event) => setFormData({ ...formData, address: event.target.value })} />
            </div>
            <button type="submit" className="dashboard-save">Lưu thay đổi</button>
          </form>
          <button type="button" className="dashboard-delete" onClick={handleDeleteAccount}>Xóa tài khoản</button>
        </section>

        <section className="dashboard-panel dashboard-history">
          <h2>Sản phẩm đã đăng</h2>
          {loading ? (
            <p className="dashboard-empty">Đang tải dữ liệu...</p>
          ) : dashboard?.myProducts?.length ? (
            <div className="dashboard-list">
              {dashboard.myProducts.map((product) => (
                <Link key={product._id} to={`/products/${product._id}`} className="dashboard-list-item">
                  <div>
                    <strong>{product.name}</strong>
                    <span>{product.status === 'active' ? 'Đang mở' : product.status === 'pending' ? 'Chờ duyệt' : product.status === 'sold' ? 'Đã bán' : 'Đã kết thúc'}</span>
                  </div>
                  <strong>{(product.currentPrice ?? product.startingPrice)?.toLocaleString('vi-VN')}đ</strong>
                </Link>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty">Bạn chưa đăng sản phẩm nào.</p>
          )}

          <h2>Phiên đã tham gia</h2>
          {dashboard?.participatedAuctions?.length ? (
            <div className="dashboard-list">
              {dashboard.participatedAuctions.map((item) => (
                <Link key={item.product._id} to={`/products/${item.product._id}`} className="dashboard-list-item">
                  <div>
                    <strong>{item.product.name}</strong>
                    <span>{item.isLeading ? 'Đang dẫn đầu' : 'Đã bị vượt giá'}</span>
                  </div>
                  <strong>{item.myHighestBid?.toLocaleString('vi-VN')}đ</strong>
                </Link>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty">Bạn chưa tham gia phiên đấu giá nào.</p>
          )}
        </section>
      </div>
    </div>
  );
}
