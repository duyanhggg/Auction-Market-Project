import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useFilterStore } from '../store/filterStore';

const API_URL = 'http://localhost:5000/api';
const SERVER_URL = 'http://localhost:5000';
const getImageUrl = (item) => {
  const image = item.imageUrl || item.imgaeUrl;
  if (!image) return 'https://placehold.co/400x260?text=Do+Cu';
  return image.startsWith('/uploads/') ? `${SERVER_URL}${image}` : image;
};

function MiniCountdown({ endTime }) {
  const [label, setLabel] = useState('');
  const [urgent, setUrgent] = useState(false);

  useEffect(() => {
    const update = () => {
      const diff = new Date(endTime).getTime() - Date.now();
      if (diff <= 0) {
        setLabel('Đã kết thúc');
        setUrgent(false);
        return;
      }
      setUrgent(diff < 5 * 60 * 1000);
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / 1000 / 60) % 60);
      const s = Math.floor((diff / 1000) % 60);
      const pad = (n) => String(n).padStart(2, '0');
      setLabel(d > 0 ? `${d} ngày ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}`);
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [endTime]);

  return (
    <span
      style={{
        fontSize: '12px',
        fontWeight: 'bold',
        color: label === 'Đã kết thúc' ? '#6b7280' : urgent ? '#b71c1c' : '#b45309',
      }}
    >
      ⏳ {label}
    </span>
  );
}

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const {
    searchInput,
    searchQuery,
    status,
    minPrice,
    maxPrice,
    sort,
    page,
    setSearchInput,
    setSearchQuery,
    setStatus,
    setMinPrice,
    setMaxPrice,
    setSort,
    setPage,
    resetFilters,
  } = useFilterStore();

  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        page: String(page),
        limit: '8',
        status,
        sort,
      });

      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (minPrice !== '') params.append('minPrice', minPrice);
      if (maxPrice !== '') params.append('maxPrice', maxPrice);

      const res = await fetch(`${API_URL}/products?${params.toString()}`);
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || 'Không thể tải danh sách sản phẩm');
      }

      setProducts(json.data || []);
      setTotalPages(json.totalPages || 1);
      setTotalItems(json.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [page, status, sort, searchQuery, minPrice, maxPrice]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const handleResetFilters = () => resetFilters();

  const renderStatusBadge = (itemStatus) => {
    const map = {
      active: { text: 'Đang đấu giá', bg: '#dcfce7', color: '#166534' },
      sold: { text: 'Đã có người mua', bg: '#dbeafe', color: '#1e40af' },
      expired: { text: 'Hết hạn', bg: '#f3f4f6', color: '#4b5563' },
    };
    const info = map[itemStatus] || { text: itemStatus, bg: '#eee', color: '#333' };
    return (
      <span
        style={{
          padding: '3px 8px',
          borderRadius: '4px',
          fontSize: '11px',
          fontWeight: 'bold',
          backgroundColor: info.bg,
          color: info.color,
        }}
      >
        {info.text}
      </span>
    );
  };

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <h1 style={styles.heroTitle}>🏷️ Sàn Đấu Giá Chợ Đồ Cũ Trực Tuyến</h1>
        <p style={styles.heroSub}>
          Săn đồ cũ chất lượng với mức giá tự chọn — Minh bạch từng bước giá, công khai lịch sử trả giá
        </p>
        <div style={{ marginTop: '16px' }}>
          <Link to="/create-product" style={styles.heroBtn}>
            + Đăng bán món đồ của bạn
          </Link>
        </div>
      </div>

      <div style={styles.filterBox}>
        <form onSubmit={handleSearchSubmit} style={styles.searchRow}>
          <input
            type="text"
            placeholder="Tìm kiếm tên sản phẩm, từ khóa mô tả..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={styles.searchInput}
          />
          <button type="submit" style={styles.searchBtn}>
            Tìm kiếm
          </button>
          <button type="button" onClick={handleResetFilters} style={styles.resetBtn}>
            Đặt lại
          </button>
        </form>

        <div style={styles.filterControls}>
          <div style={styles.controlGroup}>
            <label style={styles.controlLabel}>Trạng thái:</label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              style={styles.select}
            >
              <option value="active">Đang đấu giá</option>
              <option value="sold">Đã bán thành công</option>
              <option value="expired">Đã hết hạn</option>
              <option value="all">Tất cả phiên</option>
            </select>
          </div>

          <div style={styles.controlGroup}>
            <label style={styles.controlLabel}>Sắp xếp:</label>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              style={styles.select}
            >
              <option value="newest">Mới đăng nhất</option>
              <option value="endingSoon">Sắp hết giờ</option>
              <option value="priceAsc">Giá thấp đến cao</option>
              <option value="priceDesc">Giá cao đến thấp</option>
            </select>
          </div>

          <div style={styles.controlGroup}>
            <label style={styles.controlLabel}>Giá từ (VNĐ):</label>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              style={styles.priceInput}
            />
          </div>

          <div style={styles.controlGroup}>
            <label style={styles.controlLabel}>Đến (VNĐ):</label>
            <input
              type="number"
              min="0"
              placeholder="Không giới hạn"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              style={styles.priceInput}
            />
          </div>
        </div>
      </div>

      <div style={{ marginBottom: '14px', color: '#555', fontSize: '14px' }}>
        Tìm thấy <strong>{totalItems}</strong> sản phẩm phù hợp
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px 0', color: '#666' }}>
          Đang tải danh sách phiên đấu giá...
        </div>
      ) : products.length === 0 ? (
        <div style={styles.emptyBox}>
          <p style={{ marginBottom: '12px', fontSize: '16px' }}>
            Không tìm thấy sản phẩm nào khớp với điều kiện lọc hiện tại.
          </p>
          <button onClick={handleResetFilters} style={styles.searchBtn}>
            Xem tất cả phiên đang mở
          </button>
        </div>
      ) : (
        <>
          <div style={styles.grid}>
            {products.map((item) => {
              const displayPrice = item.currentPrice ?? item.startingPrice;
              return (
                <div key={item._id} style={styles.card}>
                  <Link to={`/products/${item._id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <img
                      src={getImageUrl(item)}
                      alt={item.name}
                      onError={(e) => {
                        e.currentTarget.src = 'https://placehold.co/400x260?text=Do+Cu';
                      }}
                      style={styles.cardImg}
                    />
                  </Link>

                  <div style={styles.cardBody}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '8px',
                      }}
                    >
                      {renderStatusBadge(item.status)}
                      <MiniCountdown endTime={item.endTime} />
                    </div>

                    <Link to={`/products/${item._id}`} style={styles.cardTitle}>
                      {item.name}
                    </Link>

                    <p style={styles.cardSeller}>
                      Người bán: <strong>{item.sellerId?.fullName || 'Thành viên'}</strong>
                    </p>

                    <div style={styles.priceBox}>
                      <span style={{ fontSize: '12px', color: '#666' }}>Giá hiện tại</span>
                      <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#b71c1c' }}>
                        {displayPrice?.toLocaleString('vi-VN')} VNĐ
                      </div>
                      <span style={{ fontSize: '11px', color: '#666' }}>
                        Bước giá: +{(item.bidStep || 1000).toLocaleString('vi-VN')}đ
                      </span>
                    </div>

                    <Link to={`/products/${item._id}`} style={styles.bidBtn}>
                      {item.status === 'active' ? 'Tham gia đấu giá →' : 'Xem kết quả →'}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div style={styles.pagination}>
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                style={{ ...styles.pageBtn, opacity: page <= 1 ? 0.5 : 1 }}
              >
                ← Trang trước
              </button>
              <span style={{ fontSize: '14px', fontWeight: '600' }}>
                Trang {page} / {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                style={{ ...styles.pageBtn, opacity: page >= totalPages ? 0.5 : 1 }}
              >
                Trang sau →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const styles = {
  page: {
    maxWidth: '1160px',
    margin: '0 auto',
    padding: '24px 16px 48px',
    width: '100%',
  },
  hero: {
    background: 'linear-gradient(135deg, #b71c1c 0%, #7f1d1d 100%)',
    color: '#fff',
    padding: '32px 24px',
    borderRadius: '12px',
    textAlign: 'center',
    marginBottom: '24px',
  },
  heroTitle: { fontSize: '26px', marginBottom: '8px' },
  heroSub: { fontSize: '15px', color: '#fecaca', maxWidth: '640px', margin: '0 auto' },
  heroBtn: {
    display: 'inline-block',
    padding: '10px 20px',
    backgroundColor: '#fff',
    color: '#b71c1c',
    borderRadius: '6px',
    textDecoration: 'none',
    fontWeight: 'bold',
    fontSize: '14px',
  },
  filterBox: {
    backgroundColor: '#fff',
    padding: '16px',
    borderRadius: '10px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.06)',
    marginBottom: '20px',
  },
  searchRow: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    marginBottom: '12px',
  },
  searchInput: {
    flex: 1,
    minWidth: '220px',
    padding: '10px 12px',
    border: '1px solid #ccc',
    borderRadius: '6px',
    fontSize: '14px',
  },
  searchBtn: {
    padding: '10px 18px',
    backgroundColor: '#b71c1c',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  resetBtn: {
    padding: '10px 14px',
    backgroundColor: '#f3f4f6',
    color: '#374151',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  filterControls: {
    display: 'flex',
    gap: '14px',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  controlGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  controlLabel: { fontSize: '13px', fontWeight: '600', color: '#4b5563' },
  select: {
    padding: '7px 10px',
    borderRadius: '6px',
    border: '1px solid #ccc',
    fontSize: '13px',
    backgroundColor: '#fff',
  },
  priceInput: {
    width: '120px',
    padding: '7px 10px',
    borderRadius: '6px',
    border: '1px solid #ccc',
    fontSize: '13px',
  },
  errorBox: {
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    padding: '10px 14px',
    borderRadius: '6px',
    marginBottom: '14px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
    gap: '20px',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: '10px',
    overflow: 'hidden',
    boxShadow: '0 2px 10px rgba(0,0,0,0.07)',
    display: 'flex',
    flexDirection: 'column',
  },
  cardImg: {
    width: '100%',
    height: '185px',
    objectFit: 'cover',
    backgroundColor: '#f3f4f6',
  },
  cardBody: {
    padding: '14px',
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#1f2937',
    textDecoration: 'none',
    marginBottom: '6px',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  cardSeller: {
    fontSize: '12px',
    color: '#6b7280',
    marginBottom: '10px',
  },
  priceBox: {
    backgroundColor: '#fef2f2',
    padding: '8px 10px',
    borderRadius: '6px',
    marginTop: 'auto',
    marginBottom: '12px',
  },
  bidBtn: {
    display: 'block',
    textAlign: 'center',
    padding: '10px',
    backgroundColor: '#d32f2f',
    color: '#fff',
    borderRadius: '6px',
    textDecoration: 'none',
    fontWeight: '600',
    fontSize: '14px',
  },
  emptyBox: {
    textAlign: 'center',
    backgroundColor: '#fff',
    padding: '48px 20px',
    borderRadius: '10px',
    color: '#666',
  },
  pagination: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '16px',
    marginTop: '28px',
  },
  pageBtn: {
    padding: '8px 16px',
    backgroundColor: '#fff',
    border: '1px solid #ccc',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: '600',
  },
};