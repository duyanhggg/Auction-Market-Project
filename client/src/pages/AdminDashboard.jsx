import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_URL, getProductImageUrl } from '../lib/api';

const ADMIN_URL = `${API_URL}/admin`;

export default function AdminDashboard() {
  const { user, accessToken } = useAuth();
  const [activeTab, setActiveTab] = useState('products');
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryForm, setCategoryForm] = useState({ name: '', icon: '', description: '' });
  const [editingCategoryId, setEditingCategoryId] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      setError('');

      const [statsRes, productRes, userRes, categoryRes] = await Promise.all([
        fetch(`${ADMIN_URL}/stats`, { headers: authHeaders }),
        fetch(`${ADMIN_URL}/products?status=${productFilter}`, { headers: authHeaders }),
        fetch(`${ADMIN_URL}/users`, { headers: authHeaders }),
        fetch(`${ADMIN_URL}/categories`, { headers: authHeaders }),
      ]);

      const [statsJson, productJson, userJson, categoryJson] = await Promise.all([
        statsRes.json(),
        productRes.json(),
        userRes.json(),
        categoryRes.json(),
      ]);

      if (!statsRes.ok) throw new Error(statsJson.message || 'Không thể tải thống kê');
      if (!productRes.ok) throw new Error(productJson.message || 'Không thể tải sản phẩm');
      if (!userRes.ok) throw new Error(userJson.message || 'Không thể tải người dùng');
      if (!categoryRes.ok) throw new Error(categoryJson.message || 'Không thể tải danh mục');

      setStats(statsJson.data);
      setProducts(productJson.data || []);
      setUsers(userJson.data || []);
      setCategories(categoryJson.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) fetchAdminData();
  }, [accessToken, productFilter]);

  if (user && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const sendProductAction = async (product, action) => {
    const confirmText = action === 'active'
      ? `Duyệt và mở phiên đấu giá cho "${product.name}"?`
      : action === 'expired'
        ? `Từ chối bài "${product.name}"?`
        : `Đóng phiên "${product.name}" ngay bây giờ? Hệ thống sẽ tự chốt người thắng hoặc hết hạn nếu chưa có bid.`;

    if (!window.confirm(confirmText)) return;

    setActionLoading(product._id);
    setMessage('');
    setError('');

    try {
      const url = action === 'close'
        ? `${ADMIN_URL}/products/${product._id}/close`
        : `${ADMIN_URL}/products/${product._id}/status`;
      const response = await fetch(url, {
        method: 'PATCH',
        headers: authHeaders,
        body: action === 'close' ? undefined : JSON.stringify({ status: action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Thao tác thất bại');

      setMessage(data.message);
      await fetchAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading('');
    }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm(`Xóa vĩnh viễn sản phẩm "${product.name}"?`)) return;
    setActionLoading(product._id);
    setMessage('');
    setError('');

    try {
      const response = await fetch(`${ADMIN_URL}/products/${product._id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Không thể xóa sản phẩm');
      setMessage(data.message);
      await fetchAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading('');
    }
  };

  const toggleUserRole = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    if (!window.confirm(`Đổi "${targetUser.fullName}" sang vai trò ${nextRole.toUpperCase()}?`)) return;

    setActionLoading(targetUser._id);
    setMessage('');
    setError('');
    try {
      const response = await fetch(`${ADMIN_URL}/users/${targetUser._id}/role`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Không thể đổi vai trò');
      setMessage(data.message);
      await fetchAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading('');
    }
  };

  const deleteUser = async (targetUser) => {
    if (!window.confirm(`Xóa tài khoản "${targetUser.fullName}"?`)) return;
    setActionLoading(targetUser._id);
    setMessage('');
    setError('');
    try {
      const response = await fetch(`${ADMIN_URL}/users/${targetUser._id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Không thể xóa người dùng');
      setMessage(data.message);
      await fetchAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading('');
    }
  };

  const resetCategoryForm = () => {
    setCategoryForm({ name: '', icon: '', description: '' });
    setEditingCategoryId('');
  };

  const startEditCategory = (category) => {
    setEditingCategoryId(category._id);
    setCategoryForm({
      name: category.name || '',
      icon: category.icon || '',
      description: category.description || '',
    });
    setMessage('');
    setError('');
  };

  const submitCategory = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    const isEditing = Boolean(editingCategoryId);
    if (!categoryForm.name.trim()) {
      setError('Vui lòng nhập tên danh mục');
      return;
    }

    try {
      setActionLoading(isEditing ? editingCategoryId : 'category-create');
      const response = await fetch(
        isEditing ? `${ADMIN_URL}/categories/${editingCategoryId}` : `${ADMIN_URL}/categories`,
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: authHeaders,
          body: JSON.stringify(categoryForm),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Không thể lưu danh mục');

      setMessage(data.message);
      resetCategoryForm();
      await fetchAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading('');
    }
  };

  const deleteCategory = async (category) => {
    if (!window.confirm(`Xóa danh mục "${category.name}"?`)) return;
    setActionLoading(category._id);
    setMessage('');
    setError('');

    try {
      const response = await fetch(`${ADMIN_URL}/categories/${category._id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Không thể xóa danh mục');
      setMessage(data.message);
      if (editingCategoryId === category._id) resetCategoryForm();
      await fetchAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading('');
    }
  };

  const statusLabel = (status) => ({
    pending: ['Chờ duyệt', 'pending'],
    active: ['Đang mở', 'active'],
    sold: ['Đã bán', 'sold'],
    expired: ['Đã kết thúc', 'expired'],
  }[status] || [status, 'expired']);

  const statCards = [
    ['Chờ duyệt', stats?.pendingProducts || 0, 'amber'],
    ['Đang mở', stats?.activeProducts || 0, 'green'],
    ['Đã bán', stats?.soldProducts || 0, 'blue'],
    ['Tổng người dùng', stats?.totalUsers || 0, 'slate'],
  ];

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">Khu vực quản trị</span>
          <h1>Trung tâm điều hành</h1>
          <p>Kiểm duyệt bài đăng, theo dõi phiên đấu giá và quản lý tài khoản.</p>
        </div>
        <div className="admin-profile">
          <div className="admin-avatar">{user?.fullName?.charAt(0)?.toUpperCase() || 'A'}</div>
          <div>
            <strong>{user?.fullName}</strong>
            <span>Quản trị viên</span>
          </div>
        </div>
      </header>

      {message && <div className="admin-alert admin-alert-success">{message}</div>}
      {error && <div className="admin-alert admin-alert-error">{error}</div>}

      <section className="admin-stats">
        {statCards.map(([label, value, tone]) => (
          <article className="admin-stat-card" key={label}>
            <span className={`admin-stat-dot ${tone}`} />
            <div>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </article>
        ))}
      </section>

      <nav className="admin-tabs" aria-label="Quản trị">
        <button className={activeTab === 'products' ? 'active' : ''} onClick={() => setActiveTab('products')}>
          Sản phẩm <span>{products.length}</span>
        </button>
        <button className={activeTab === 'users' ? 'active' : ''} onClick={() => setActiveTab('users')}>
          Người dùng <span>{users.length}</span>
        </button>
        <button className={activeTab === 'categories' ? 'active' : ''} onClick={() => setActiveTab('categories')}>
          Danh mục <span>{categories.length}</span>
        </button>
      </nav>

      {loading ? (
        <div className="admin-loading">Đang tải dữ liệu quản trị...</div>
      ) : activeTab === 'products' ? (
        <section className="admin-panel">
          <div className="admin-panel-toolbar">
            <div>
              <h2>Quản lý sản phẩm</h2>
              <p>{products.length} sản phẩm trong danh sách hiện tại</p>
            </div>
            <select value={productFilter} onChange={(event) => setProductFilter(event.target.value)} aria-label="Lọc trạng thái sản phẩm">
              <option value="all">Tất cả trạng thái</option>
              <option value="pending">Chờ duyệt</option>
              <option value="active">Đang mở</option>
              <option value="sold">Đã bán</option>
              <option value="expired">Đã kết thúc</option>
            </select>
          </div>

          {products.length === 0 ? (
            <div className="admin-empty">Không có sản phẩm phù hợp với bộ lọc.</div>
          ) : (
            <div className="admin-product-list">
              {products.map((product) => {
                const [statusText, statusTone] = statusLabel(product.status);
                return (
                  <article className="admin-product-row" key={product._id}>
                    <Link className="admin-product-image" to={`/products/${product._id}`}>
                      <img src={getProductImageUrl(product, 'https://placehold.co/160x120?text=San+pham')} alt={product.name} />
                    </Link>
                    <div className="admin-product-info">
                      <div className="admin-product-title">
                        <Link to={`/products/${product._id}`}>{product.name}</Link>
                        <span className={`admin-status ${statusTone}`}>{statusText}</span>
                      </div>
                      <p>Người đăng: <strong>{product.sellerId?.fullName || 'Thành viên'}</strong></p>
                      <div className="admin-product-meta">
                        <span>Giá hiện tại <strong>{(product.currentPrice ?? product.startingPrice)?.toLocaleString('vi-VN')}đ</strong></span>
                        <span>Kết thúc <strong>{new Date(product.endTime).toLocaleString('vi-VN')}</strong></span>
                      </div>
                    </div>
                    <div className="admin-actions">
                      {product.status === 'pending' && (
                        <>
                          <button className="admin-btn success" disabled={actionLoading === product._id} onClick={() => sendProductAction(product, 'active')}>
                            Duyệt mở
                          </button>
                          <button className="admin-btn secondary" disabled={actionLoading === product._id} onClick={() => sendProductAction(product, 'expired')}>
                            Từ chối
                          </button>
                        </>
                      )}
                      {product.status === 'active' && (
                        <button className="admin-btn warning" disabled={actionLoading === product._id} onClick={() => sendProductAction(product, 'close')}>
                          Đóng sớm
                        </button>
                      )}
                      <button className="admin-btn danger" disabled={actionLoading === product._id} onClick={() => deleteProduct(product)}>
                        Xóa
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : activeTab === 'users' ? (
        <section className="admin-panel">
          <div className="admin-panel-toolbar">
            <div>
              <h2>Quản lý người dùng</h2>
              <p>{users.length} tài khoản trong hệ thống</p>
            </div>
          </div>

          {users.length === 0 ? (
            <div className="admin-empty">Chưa có người dùng.</div>
          ) : (
            <div className="admin-user-table">
              <div className="admin-user-head">
                <span>Người dùng</span>
                <span>Email</span>
                <span>Vai trò</span>
                <span>Thao tác</span>
              </div>
              {users.map((targetUser) => {
                const isSelf = (user?._id || user?.id) === targetUser._id;
                return (
                  <div className="admin-user-row" key={targetUser._id}>
                    <div className="admin-user-name">
                      <div className="admin-avatar small">{targetUser.fullName?.charAt(0)?.toUpperCase()}</div>
                      <strong>{targetUser.fullName}</strong>
                    </div>
                    <span>{targetUser.email}</span>
                    <span className={`admin-role ${targetUser.role}`}>{targetUser.role}</span>
                    {!isSelf ? (
                      <div className="admin-actions">
                        <button className="admin-btn secondary" disabled={actionLoading === targetUser._id} onClick={() => toggleUserRole(targetUser)}>
                          Đổi quyền
                        </button>
                        <button className="admin-btn danger" disabled={actionLoading === targetUser._id} onClick={() => deleteUser(targetUser)}>
                          Xóa
                        </button>
                      </div>
                    ) : (
                      <span className="admin-self">Tài khoản hiện tại</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <section className="admin-panel">
          <div className="admin-panel-toolbar">
            <div>
              <h2>Quản lý danh mục</h2>
              <p>{categories.length} danh mục sản phẩm</p>
            </div>
          </div>

          <form className="admin-category-form" onSubmit={submitCategory}>
            <div className="admin-category-fields">
              <label>
                Tên danh mục *
                <input
                  value={categoryForm.name}
                  onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })}
                  placeholder="Ví dụ: Máy ảnh film"
                  maxLength={60}
                  required
                />
              </label>
              <label>
                Biểu tượng
                <input
                  value={categoryForm.icon}
                  onChange={(event) => setCategoryForm({ ...categoryForm, icon: event.target.value })}
                  placeholder="📷"
                  maxLength={4}
                />
              </label>
              <label className="wide">
                Mô tả ngắn
                <input
                  value={categoryForm.description}
                  onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })}
                  placeholder="Mô tả các mặt hàng thuộc danh mục"
                  maxLength={300}
                />
              </label>
            </div>
            <div className="admin-category-actions">
              <button type="submit" className="admin-btn success" disabled={actionLoading === 'category-create' || Boolean(editingCategoryId && actionLoading === editingCategoryId)}>
                {editingCategoryId ? 'Lưu thay đổi' : '+ Thêm danh mục'}
              </button>
              {editingCategoryId && (
                <button type="button" className="admin-btn secondary" onClick={resetCategoryForm}>
                  Hủy sửa
                </button>
              )}
            </div>
          </form>

          {categories.length === 0 ? (
            <div className="admin-empty">Chưa có danh mục nào.</div>
          ) : (
            <div className="admin-category-list">
              {categories.map((category) => (
                <div className="admin-category-row" key={category._id}>
                  <span className="admin-category-icon">{category.icon || '📦'}</span>
                  <div className="admin-category-info">
                    <strong>{category.name}</strong>
                    <span>{category.description || 'Chưa có mô tả'}</span>
                  </div>
                  <span className="admin-category-count">{category.productCount || 0} sản phẩm</span>
                  <div className="admin-actions">
                    <button className="admin-btn secondary" onClick={() => startEditCategory(category)}>
                      Sửa
                    </button>
                    <button
                      className="admin-btn danger"
                      disabled={actionLoading === category._id}
                      onClick={() => deleteCategory(category)}
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
