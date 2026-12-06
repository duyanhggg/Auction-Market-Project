import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFilterStore } from '../store/filterStore';
import { API_URL, getProductImageUrl } from '../lib/api';

const formatPrice = (value) => Number(value || 0).toLocaleString('vi-VN');
const CATEGORY_PAGE_SIZE = 8;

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
    <span className={`home-countdown ${urgent ? 'urgent' : ''} ${label === 'Đã kết thúc' ? 'ended' : ''}`}>
      ⏳ {label}
    </span>
  );
}

function StatusBadge({ status }) {
  const map = {
    active: { text: 'Đang đấu giá', tone: 'active' },
    sold: { text: 'Đã có người mua', tone: 'sold' },
    expired: { text: 'Hết hạn', tone: 'expired' },
    pending: { text: 'Chờ duyệt', tone: 'pending' },
  };
  const info = map[status] || { text: status, tone: 'expired' };
  return <span className={`home-status ${info.tone}`}>{info.text}</span>;
}

function getDiscount(product) {
  if (typeof product.discountPercent === 'number') return product.discountPercent;
  const current = product.currentPrice ?? product.startingPrice ?? 0;
  const market = product.marketPrice || 0;
  return market > current && current > 0 ? Math.round((1 - current / market) * 100) : 0;
}

function ProductCard({ product }) {
  const currentPrice = product.currentPrice ?? product.startingPrice;
  const discount = getDiscount(product);
  const category = product.categoryId;

  return (
    <article className="home-card">
      <Link to={`/products/${product._id}`} className="home-card-media">
        <img
          src={getProductImageUrl(product)}
          alt={product.name}
          onError={(event) => {
            event.currentTarget.src = 'https://placehold.co/400x260?text=Do+Cu';
          }}
        />
        <div className="home-card-badges">
          <StatusBadge status={product.status} />
          {discount > 0 && <span className="home-discount">-{discount}%</span>}
        </div>
        {category?.name && (
          <span className="home-card-category">
            {category.icon || '📦'} {category.name}
          </span>
        )}
      </Link>

      <div className="home-card-body">
        <Link to={`/products/${product._id}`} className="home-card-title">
          {product.name}
        </Link>
        <p className="home-card-seller">
          Người bán: <strong>{product.sellerId?.fullName || 'Thành viên'}</strong>
        </p>

        <div className="home-price-box">
          <div>
            <span>Giá hiện tại</span>
            <strong>{formatPrice(currentPrice)} VNĐ</strong>
          </div>
          {product.marketPrice > 0 && product.marketPrice > currentPrice && (
            <span className="home-market-price">Giá thị trường {formatPrice(product.marketPrice)}đ</span>
          )}
          <small>Bước giá +{formatPrice(product.bidStep || 1000)}đ</small>
        </div>

        <div className="home-card-footer">
          <MiniCountdown endTime={product.endTime} />
          <Link to={`/products/${product._id}`} className="home-card-cta">
            {product.status === 'active' ? 'Đấu giá →' : 'Xem kết quả →'}
          </Link>
        </div>
      </div>
    </article>
  );
}

function DealCard({ product }) {
  const currentPrice = product.currentPrice ?? product.startingPrice;
  const discount = getDiscount(product);

  return (
    <Link to={`/products/${product._id}`} className="home-deal-card">
      <div className="home-deal-media">
        <img
          src={getProductImageUrl(product)}
          alt={product.name}
          onError={(event) => {
            event.currentTarget.src = 'https://placehold.co/300x220?text=Do+Cu';
          }}
        />
        {discount > 0 ? (
          <span className="home-discount large">-{discount}%</span>
        ) : (
          <span className="home-deal-tag">Giá tốt</span>
        )}
      </div>
      <div className="home-deal-body">
        <span className="home-deal-category">
          {product.categoryId?.icon || '📦'} {product.categoryId?.name || 'Đồ cũ'}
        </span>
        <strong>{product.name}</strong>
        <div className="home-deal-price">
          <span>{formatPrice(currentPrice)}đ</span>
          {product.marketPrice > currentPrice && (
            <del>{formatPrice(product.marketPrice)}đ</del>
          )}
        </div>
        <MiniCountdown endTime={product.endTime} />
      </div>
    </Link>
  );
}

export default function Home() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dealsLoading, setDealsLoading] = useState(true);
  const [error, setError] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [categoryPage, setCategoryPage] = useState(0);

  const {
    searchInput,
    searchQuery,
    status,
    category,
    dealsOnly,
    minPrice,
    maxPrice,
    sort,
    page,
    setSearchInput,
    setSearchQuery,
    setStatus,
    setCategory,
    setDealsOnly,
    setMinPrice,
    setMaxPrice,
    setSort,
    setPage,
    resetFilters,
  } = useFilterStore();

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const response = await fetch(`${API_URL}/categories`);
        const json = await response.json();
        if (response.ok) setCategories(json.data || []);
      } catch {
        setCategories([]);
      }
    };
    loadCategories();
  }, []);

  useEffect(() => {
    const loadDeals = async () => {
      try {
        setDealsLoading(true);
        const response = await fetch(`${API_URL}/products/deals?limit=8`);
        const json = await response.json();
        if (response.ok) setDeals(json.data || []);
      } catch {
        setDeals([]);
      } finally {
        setDealsLoading(false);
      }
    };
    loadDeals();
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError('');

        const params = new URLSearchParams({
          page: String(page),
          limit: '9',
          status,
          sort,
        });

        if (category !== 'all') params.append('category', category);
        if (dealsOnly) params.append('dealsOnly', 'true');
        if (searchQuery.trim()) params.append('search', searchQuery.trim());
        if (minPrice !== '') params.append('minPrice', minPrice);
        if (maxPrice !== '') params.append('maxPrice', maxPrice);

        const response = await fetch(`${API_URL}/products?${params.toString()}`);
        const json = await response.json();

        if (!response.ok) {
          throw new Error(json.message || 'Không thể tải danh sách sản phẩm');
        }

        setProducts(json.data || []);
        setTotalPages(json.totalPages || 1);
        setTotalItems(json.total || 0);
      } catch (err) {
        setError(err.message);
        setProducts([]);
        setTotalPages(1);
        setTotalItems(0);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [page, status, sort, searchQuery, minPrice, maxPrice, category, dealsOnly]);

  const selectedCategory = useMemo(
    () => categories.find((item) => item.slug === category),
    [categories, category]
  );

  const totalCategorized = useMemo(
    () =>
      categories.length
        ? categories.reduce((sum, item) => sum + (item.productCount || 0), 0)
        : totalItems,
    [categories, totalItems]
  );

  const categoryPageCount = Math.max(1, Math.ceil(categories.length / CATEGORY_PAGE_SIZE));
  const safeCategoryPage = Math.min(categoryPage, categoryPageCount - 1);
  const visibleCategories = categories.slice(
    safeCategoryPage * CATEGORY_PAGE_SIZE,
    (safeCategoryPage + 1) * CATEGORY_PAGE_SIZE
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    category !== 'all' ||
    dealsOnly ||
    minPrice !== '' ||
    maxPrice !== '' ||
    status !== 'active';

  const showDeals =
    !hasActiveFilters && sort === 'newest' && page === 1 && (deals.length > 0 || dealsLoading);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleResetFilters = () => {
    resetFilters();
    setCategoryPage(0);
  };

  const handleCategorySelect = (slug) => {
    setCategory(slug);
    setPage(1);
    if (slug === 'all') setCategoryPage(0);
  };

  const goCategoryPage = (nextPage) => {
    setCategoryPage(Math.max(0, Math.min(nextPage, categoryPageCount - 1)));
  };

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="home-eyebrow">Chợ đấu giá đồ cũ PTIT</span>
          <h1>Đồ cũ giá tốt, đấu giá minh bạch</h1>
          <p>
            Hàng ngàn món đồ cũ chất lượng được phân loại rõ ràng. Tìm nhanh theo danh mục,
            lọc theo khoảng giá và chốt deal hời trước khi phiên kết thúc.
          </p>

          <form className="home-search" onSubmit={handleSearchSubmit}>
            <span className="home-search-icon" aria-hidden="true">🔍</span>
            <input
              type="text"
              placeholder="Tìm sản phẩm, thương hiệu, mô tả..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Tìm kiếm sản phẩm"
            />
            <button type="submit">Tìm kiếm</button>
          </form>

          <div className="home-hero-stats">
            <span><strong>{totalItems}</strong> sản phẩm phù hợp</span>
            <span><strong>{categories.length}</strong> danh mục</span>
            <span>🔥 Deal mới mỗi ngày</span>
          </div>
        </div>

        <div className="home-hero-panel">
          <span className="home-hero-panel-label">Gợi ý nhanh</span>
          <button type="button" onClick={() => { setSort('endingSoon'); setPage(1); }}>
            ⏰ Sắp hết giờ
          </button>
          <button type="button" onClick={() => { setSort('priceAsc'); setPage(1); }}>
            💰 Giá thấp nhất
          </button>
          <button type="button" onClick={() => { setCategory('all'); setSort('newest'); setPage(1); }}>
            🆕 Mới đăng
          </button>
          <Link to="/create-product" className="home-hero-sell">+ Đăng bán món đồ</Link>
        </div>
      </section>

      <section className="home-category-section">
        <p className="home-category-intro">
          Khám phá <strong>{totalCategorized}</strong> sản phẩm đồ cũ theo từng loại.
          Chọn loại bạn quan tâm để lọc nhanh theo ngân sách.
        </p>

        <div className="home-category-panel">
          <div className="home-category-panel-head">
            <div className="home-category-panel-title">
              <h2>Chọn loại sản phẩm</h2>
              {selectedCategory && (
                <span className="home-category-current">
                  Đang lọc: {selectedCategory.icon} {selectedCategory.name}
                </span>
              )}
            </div>
            <div className="home-category-panel-actions">
              <button
                type="button"
                className="home-category-all"
                onClick={() => handleCategorySelect('all')}
              >
                Tất cả
              </button>
              <button
                type="button"
                className="home-category-arrow"
                onClick={() => goCategoryPage(safeCategoryPage - 1)}
                disabled={safeCategoryPage <= 0}
                aria-label="Trang danh mục trước"
              >
                ‹
              </button>
              <button
                type="button"
                className="home-category-arrow"
                onClick={() => goCategoryPage(safeCategoryPage + 1)}
                disabled={safeCategoryPage >= categoryPageCount - 1}
                aria-label="Trang danh mục sau"
              >
                ›
              </button>
            </div>
          </div>

          {categories.length === 0 ? (
            <div className="home-category-tiles">
              {Array.from({ length: CATEGORY_PAGE_SIZE }).map((_, index) => (
                <div className="home-category-tile skeleton" key={index} />
              ))}
            </div>
          ) : (
            <div className="home-category-tiles">
              {visibleCategories.map((item) => (
                <button
                  type="button"
                  key={item._id}
                  className={`home-category-tile ${category === item.slug ? 'active' : ''}`}
                  onClick={() => handleCategorySelect(item.slug)}
                >
                  <span className="home-category-tile-icon">{item.icon || '📦'}</span>
                  <span className="home-category-tile-name">{item.name}</span>
                  <span className="home-category-tile-count">{item.productCount || 0} sản phẩm</span>
                </button>
              ))}
            </div>
          )}

          {categoryPageCount > 1 && (
            <div className="home-category-dots">
              {Array.from({ length: categoryPageCount }).map((_, index) => (
                <button
                  type="button"
                  key={index}
                  className={safeCategoryPage === index ? 'active' : ''}
                  onClick={() => goCategoryPage(index)}
                  aria-label={`Trang danh mục ${index + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {showDeals && (
        <section className="home-deals">
          <div className="home-section-head">
            <div>
              <span className="home-kicker hot">🔥 Giá tốt</span>
              <h2>Deal đồ cũ đáng chốt hôm nay</h2>
              <p>Những món đồ có mức giá hấp dẫn nhất, ưu tiên sản phẩm thấp hơn giá thị trường.</p>
            </div>
            <button
              type="button"
              className="home-link-btn"
              onClick={() => { setSort('priceAsc'); setPage(1); }}
            >
              Xem thêm →
            </button>
          </div>

          {dealsLoading ? (
            <div className="home-deals-grid">
              {Array.from({ length: 4 }).map((_, index) => (
                <div className="home-deal-skeleton" key={index} />
              ))}
            </div>
          ) : (
            <div className="home-deals-grid">
              {deals.slice(0, 4).map((product) => (
                <DealCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="home-listing">
        <aside className="home-filters">
          <div className="home-filter-head">
            <h2>Bộ lọc</h2>
            <button type="button" onClick={handleResetFilters}>Đặt lại</button>
          </div>

          <div className="home-filter-group">
            <label htmlFor="filter-category">Danh mục</label>
            <select
              id="filter-category"
              value={category}
              onChange={(event) => handleCategorySelect(event.target.value)}
            >
              <option value="all">Tất cả danh mục</option>
              {categories.map((item) => (
                <option key={item._id} value={item.slug}>
                  {item.icon} {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="home-filter-group">
            <label className="home-checkbox" htmlFor="filter-deals">
              <input
                id="filter-deals"
                type="checkbox"
                checked={dealsOnly}
                onChange={(event) => { setDealsOnly(event.target.checked); setPage(1); }}
              />
              <span>🔥 Chỉ hiện sản phẩm <strong>Giá tốt</strong></span>
            </label>
          </div>

          <div className="home-filter-group">
            <label>Khoảng giá (VNĐ)</label>
            <div className="home-price-inputs">
              <input
                type="number"
                min="0"
                placeholder="Từ"
                value={minPrice}
                onChange={(event) => { setMinPrice(event.target.value); setPage(1); }}
              />
              <span>—</span>
              <input
                type="number"
                min="0"
                placeholder="Đến"
                value={maxPrice}
                onChange={(event) => { setMaxPrice(event.target.value); setPage(1); }}
              />
            </div>
            <div className="home-price-presets">
              {[
                ['Dưới 500K', '', '500000'],
                ['500K - 2 triệu', '500000', '2000000'],
                ['Trên 2 triệu', '2000000', ''],
              ].map(([label, min, max]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setMinPrice(min);
                    setMaxPrice(max);
                    setPage(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="home-filter-group">
            <label htmlFor="filter-status">Trạng thái</label>
            <select
              id="filter-status"
              value={status}
              onChange={(event) => { setStatus(event.target.value); setPage(1); }}
            >
              <option value="active">Đang đấu giá</option>
              <option value="sold">Đã bán thành công</option>
              <option value="expired">Đã hết hạn</option>
              <option value="all">Tất cả phiên</option>
            </select>
          </div>

          <div className="home-filter-group">
            <label htmlFor="filter-sort">Sắp xếp</label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(event) => { setSort(event.target.value); setPage(1); }}
            >
              <option value="newest">Mới đăng nhất</option>
              <option value="endingSoon">Sắp hết giờ</option>
              <option value="priceAsc">Giá thấp đến cao</option>
              <option value="priceDesc">Giá cao đến thấp</option>
            </select>
          </div>

          <div className="home-filter-note">
            <strong>💡 Mẹo săn giá tốt</strong>
            <p>Ưu tiên mục “Giá tốt”, lọc theo danh mục bạn quan tâm và đặt giá sát giờ kết thúc.</p>
          </div>
        </aside>

        <div className="home-results">
          <div className="home-results-head">
            <div>
              <h2>{selectedCategory ? selectedCategory.name : 'Tất cả sản phẩm'}</h2>
              <p>
                Tìm thấy <strong>{totalItems}</strong> sản phẩm
                {searchQuery.trim() && <> cho từ khóa “<strong>{searchQuery}</strong>”</>}
              </p>
            </div>
            {hasActiveFilters && (
              <button type="button" className="home-clear-btn" onClick={handleResetFilters}>
                ✕ Xóa bộ lọc
              </button>
            )}
          </div>

          {error && <div className="home-error">{error}</div>}

          {loading ? (
            <div className="home-product-grid">
              {Array.from({ length: 6 }).map((_, index) => (
                <div className="home-card-skeleton" key={index} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="home-empty">
              <span>🔎</span>
              <h3>Không tìm thấy sản phẩm phù hợp</h3>
              <p>Thử đổi danh mục, khoảng giá hoặc từ khóa tìm kiếm khác nhé.</p>
              <button type="button" onClick={handleResetFilters}>Xem tất cả phiên đang mở</button>
            </div>
          ) : (
            <>
              <div className="home-product-grid">
                {products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="home-pagination">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    ← Trang trước
                  </button>
                  <span>Trang <strong>{page}</strong> / {totalPages}</span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Trang sau →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
