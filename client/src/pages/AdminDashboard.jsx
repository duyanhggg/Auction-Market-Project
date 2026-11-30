import { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:5000/api/admin';

export default function AdminDashboard() {
  const { user, token } = useAuth();

  const [activeTab, setActiveTab] = useState('products');
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [productFilter, setProductFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (user && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      setError('');

      const [statsRes, prodRes, usersRes] = await Promise.all([
        fetch(`${API_URL}/stats`, { headers: authHeaders }),
        fetch(`${API_URL}/products?status=${productFilter}`, { headers: authHeaders }),
        fetch(`${API_URL}/users`, { headers: authHeaders }),
      ]);

      const [statsJson, prodJson, usersJson] = await Promise.all([
        statsRes.json(),
        prodRes.json(),
        usersRes.json(),
      ]);

      if (!statsRes.ok) throw new Error(statsJson.message || 'Không thể tải thống kê');
      if (!prodRes.ok) throw new Error(prodJson.message || 'Không thể tải danh sách sản phẩm');
      if (!usersRes.ok) throw new Error(usersJson.message || 'Không thể tải danh sách người dùng');

      setStats(statsJson.data);
      setProducts(prodJson.data || []);
      setUsers(usersJson.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchAdminData();
  }, [token, productFilter]);

  const handleChangeProductStatus = async (productId, newStatus) => {
    setMessage('');
    setError('');
    try {
      const res = await fetch(`${API_URL}/products/${productId}/status`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Cập nhật trạng thái thất bại');

      setMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteProduct = async (productId, productName) => {
    if (!window.confirm(`Xác nhận xóa vĩnh viễn sản phẩm "${productName}"?`)) return;
    setMessage('');
    setError('');
    try {
      const res = await fetch(`${API_URL}/products/${productId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Xóa sản phẩm thất bại');

      setMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleUserRole = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    if (!window.confirm(`Đổi vai trò của "${targetUser.fullName}" sang ${nextRole.toUpperCase()}?`)) {
      return;
    }
    setMessage('');
    setError('');
    try {
      const res = await fetch(`${API_URL}/users/${targetUser._id}/role`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Đổi vai trò thất bại');

      setMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`Xác nhận xóa tài khoản "${targetUser.fullName}"?`)) return;
    setMessage('');
    setError('');
    try {
      const res = await fetch(`${API_URL}/users/${targetUser._id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Xóa người dùng thất bại');

      setMessage(data.message);
      fetchAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  const renderStatusPill = (st) => {
    const stylesMap = {
      pending: { label: 'Chờ duyệt', bg: '#fef3c7', color: '#92400e' },
      active: { label: 'Đang mở', bg: '#dcfce7', color: '#166534' },
      sold: { label: 'Đã bán', bg: '#dbeafe', color: '#1e40af' },
      expired: { label: 'Hết hạn', bg: '#f3f4f6', color: '#4b5563' },
    };
    const item = stylesMap[st] || { label: st, bg: '#eee', color: '#333' };
    return (
      <span
        style={{
          padding: '3px 8px',
          borderRadius: '4px',
          fontSize: '12px',
          fontWeight: 'bold',
          backgroundColor: item.bg,
          color: item.color,
        }}
      >
        {item.label}
      </span>
    );
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>🛡️ Bảng Điều Khiển Quản Trị Hệ Thống</h2>

      {message && <div style={styles.successBox}>{message}</div>}
      {error && <div style={styles.errorBox}>{error}</div>}

      {stats && (
        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Chờ duyệt mở phiên</div>
            <div style={{ ...styles.statNum, color: '#d97706' }}>{stats.pendingProducts}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Đang đấu giá</div>
            <div style={{ ...styles.statNum, color: '#059669' }}>{stats.activeProducts}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Đã bán thành công</div>
            <div style={{ ...styles.statNum, color: '#2563eb' }}>{stats.soldProducts}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Tổng người dùng</div>
            <div style={{ ...styles.statNum, color: '#374151' }}>{stats.totalUsers}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Tổng lượt trả giá</div>
            <div style={{ ...styles.statNum, color: '#b71c1c' }}>{stats.totalBids}</div>
          </div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Tổng giá trị chốt đơn</div>
            <div style={{ ...styles.statNum, fontSize: '18px', color: '#047857' }}>
              {stats.totalRevenue.toLocaleString('vi-VN')}đ
            </div>
          </div>
        </div>
      )}

      <div style={styles.tabBar}>
        <button
          onClick={() => setActiveTab('products')}
          style={activeTab === 'products' ? styles.tabActive : styles.tabBtn}
        >
          📦 Kiểm duyệt Sản phẩm ({products.length})
        </button>
        <button
          onClick={() => setActiveTab('users')}
          style={activeTab === 'users' ? styles.tabActive : styles.tabBtn}
        >
          👥 Quản lý Người dùng ({users.length})
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px' }}>Đang tải dữ liệu quản trị...</div>
      ) : activeTab === 'products' ? (
        <div style={styles.panel}>
          <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <label style={{ fontWeight: '600', fontSize: '14px' }}>Lọc trạng thái:</label>
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              style={styles.select}
            >
              <option value="all">Tất cả sản phẩm</option>
              <option value="pending">Chờ duyệt (pending)</option>
              <option value="active">Đang đấu giá (active)</option>
              <option value="sold">Đã bán (sold)</option>
              <option value="expired">Hết hạn (expired)</option>
            </select>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.theadRow}>
                  <th style={styles.th}>Sản phẩm</th>
                  <th style={styles.th}>Người đăng</th>
                  <th style={styles.th}>Giá hiện tại</th>
                  <th style={styles.th}>Hạn kết thúc</th>
                  <th style={styles.th}>Trạng thái</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id} style={styles.tr}>
                    <td style={styles.td}>
                      <Link
                        to={`/products/${p._id}`}
                        style={{ fontWeight: '600', color: '#b71c1c', textDecoration: 'none' }}
                      >
                        {p.name}
                      </Link>
                    </td>
                    <td style={styles.td}>
                      {p.sellerId?.fullName || 'N/A'}
                      <div style={{ fontSize: '12px', color: '#666' }}>{p.sellerId?.email}</div>
                    </td>
                    <td style={styles.td}>
                      <strong>{(p.currentPrice ?? p.startingPrice)?.toLocaleString('vi-VN')}đ</strong>
                    </td>
                    <td style={{ ...styles.td, fontSize: '12px' }}>
                      {new Date(p.endTime).toLocaleString('vi-VN')}
                    </td>
                    <td style={styles.td}>{renderStatusPill(p.status)}</td>
                    <td style={{ ...styles.td, textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
                        {p.status === 'pending' && (
                          <button
                            onClick={() => handleChangeProductStatus(p._id, 'active')}
                            style={styles.approveBtn}
                          >
                            ✓ Duyệt mở
                          </button>
                        )}
                        {p.status === 'active' && (
                          <button
                            onClick={() => handleChangeProductStatus(p._id, 'expired')}
                            style={styles.warnBtn}
                          >
                            Đóng phiên
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteProduct(p._id, p.name)}
                          style={styles.delBtn}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div style={styles.panel}>
          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.theadRow}>
                  <th style={styles.th}>Họ và tên</th>
                  <th style={styles.th}>Email</th>
                  <th style={styles.th}>Số điện thoại</th>
                  <th style={styles.th}>Vai trò</th>
                  <th style={{ ...styles.th, textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = (user?._id || user?.id) === u._id;
                  return (
                    <tr key={u._id} style={styles.tr}>
                      <td style={styles.td}>
                        <strong>{u.fullName}</strong> {isSelf && '(Bạn)'}
                      </td>
                      <td style={styles.td}>{u.email}</td>
                      <td style={styles.td}>{u.phone || '—'}</td>
                      <td style={styles.td}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            backgroundColor: u.role === 'admin' ? '#fee2e2' : '#f3f4f6',
                            color: u.role === 'admin' ? '#b71c1c' : '#374151',
                          }}
                        >
                          {u.role.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ ...styles.td, textAlign: 'right' }}>
                        {!isSelf && (
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              onClick={() => handleToggleUserRole(u)}
                              style={styles.warnBtn}
                            >
                              Đổi quyền
                            </button>
                            <button
                              onClick={() => handleDeleteUser(u)}
                              style={styles.delBtn}
                            >
                              Xóa
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { maxWidth: '1140px', margin: '24px auto', padding: '0 16px 48px', width: '100%' },
  heading: { color: '#b71c1c', marginBottom: '20px' },
  successBox: {
    backgroundColor: '#dcfce7',
    color: '#166534',
    padding: '10px 14px',
    borderRadius: '6px',
    marginBottom: '14px',
  },
  errorBox: {
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    padding: '10px 14px',
    borderRadius: '6px',
    marginBottom: '14px',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
    gap: '14px',
    marginBottom: '24px',
  },
  statCard: {
    backgroundColor: '#fff',
    padding: '16px',
    borderRadius: '10px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  },
  statLabel: { fontSize: '13px', color: '#6b7280', marginBottom: '6px' },
  statNum: { fontSize: '24px', fontWeight: 'bold' },
  tabBar: { display: 'flex', gap: '10px', marginBottom: '16px' },
  tabBtn: {
    padding: '10px 18px',
    backgroundColor: '#e5e7eb',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: '600',
  },
  tabActive: {
    padding: '10px 18px',
    backgroundColor: '#b71c1c',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: '600',
  },
  panel: {
    backgroundColor: '#fff',
    padding: '20px',
    borderRadius: '10px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.06)',
  },
  select: { padding: '6px 10px', borderRadius: '6px', border: '1px solid #ccc' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '14px' },
  theadRow: { backgroundColor: '#f3f4f6', borderBottom: '1px solid #ddd' },
  th: { padding: '10px', textAlign: 'left' },
  tr: { borderBottom: '1px solid #eee' },
  td: { padding: '10px' },
  approveBtn: {
    padding: '5px 10px',
    backgroundColor: '#16a34a',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: '600',
  },
  warnBtn: {
    padding: '5px 10px',
    backgroundColor: '#f59e0b',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
  },
  delBtn: {
    padding: '5px 10px',
    backgroundColor: '#374151',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
  },
};