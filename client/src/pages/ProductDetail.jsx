import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import CountdownTimer from '../components/CountdownTimer';
import { API_URL, getProductImageUrl } from '../lib/api';


const ProductDetail = () => {
  const { id } = useParams();
  const { user, accessToken } = useAuth();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [bids, setBids] = useState([]);
  const [related, setRelated] = useState([]);
  const [bidAmount, setBidAmount] = useState('');
  const [note, setNote] = useState('');
  const [isExpired, setIsExpired] = useState(false);

  // State phục vụ chức năng Sửa ghi chú (PUT /api/bids/:id)
  const [editingBidId, setEditingBidId] = useState(null);
  const [editNoteText, setEditNoteText] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const fetchProductAndBids = async (isBackground = false) => {
    try {
      if (!isBackground) setLoading(true);

      const [prodRes, bidsRes] = await Promise.all([
        fetch(`${API_URL}/products/${id}`),
        fetch(`${API_URL}/bids/product/${id}`),
      ]);

      const prodJson = await prodRes.json();
      if (!prodRes.ok) {
        throw new Error(prodJson.message || 'Không thể tải thông tin sản phẩm');
      }

      const prodData = prodJson.data || prodJson;
      setProduct(prodData);

      // Kiểm tra trạng thái hoặc thời gian hết hạn
      if (
        prodData.status === 'sold' ||
        prodData.status === 'expired' ||
        new Date(prodData.endTime) <= new Date()
      ) {
        setIsExpired(true);
      }

      // Gợi ý sẵn giá tối thiểu hợp lệ khi mới vào trang
      if (!isBackground) {
        const current = prodData.currentPrice ?? prodData.startingPrice;
        const step = prodData.bidStep || 1000;
        setBidAmount(current + step);
      }

      if (bidsRes.ok) {
        const bidsJson = await bidsRes.json();
        setBids(bidsJson.data || []);
      }
    } catch (err) {
      if (!isBackground) setError(err.message);
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    fetchProductAndBids();

    // Cập nhật giá & lịch sử đấu giá tự động mỗi 5 giây
    const interval = setInterval(() => {
      if (!isExpired) fetchProductAndBids(true);
    }, 5000);

    return () => clearInterval(interval);
  }, [id, isExpired]);

  // Gợi ý các sản phẩm cùng danh mục
  const categorySlug = product?.categoryId?.slug;
  useEffect(() => {
    if (!categorySlug) {
      setRelated([]);
      return;
    }

    let cancelled = false;
    const loadRelated = async () => {
      try {
        const response = await fetch(
          `${API_URL}/products?category=${encodeURIComponent(categorySlug)}&limit=4&status=active`
        );
        const data = await response.json();
        if (!response.ok || cancelled) return;
        setRelated(
          (data.data || []).filter((item) => item._id !== id).slice(0, 3)
        );
      } catch {
        if (!cancelled) setRelated([]);
      }
    };

    loadRelated();
    return () => {
      cancelled = true;
    };
  }, [categorySlug, id]);

  // 1. Đặt giá mới (POST /api/bids)
  const handlePlaceBid = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');

    try {
      setSubmitting(true);
      const res = await fetch(`${API_URL}/bids`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          productId: id,
          bidAmount: Number(bidAmount),
          note,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Đặt giá thất bại');

      setMessage(data.message || 'Đặt giá thành công! Giá hiện tại đã được cập nhật.');
      setNote('');
      await fetchProductAndBids(true);

      const nextStep = product?.bidStep || 1000;
      setBidAmount(Number(bidAmount) + nextStep);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Sửa ghi chú lượt đặt giá (PUT /api/bids/:id)
  const handleUpdateNote = async (bidId) => {
    setMessage('');
    setError('');
    try {
      const res = await fetch(`${API_URL}/bids/${bidId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ note: editNoteText }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể cập nhật ghi chú');

      setEditingBidId(null);
      setMessage('Đã cập nhật ghi chú đặt giá!');
      fetchProductAndBids(true);
    } catch (err) {
      setError(err.message);
    }
  };

  // 3. Rút lại lượt đặt giá trong vòng 2 phút đầu (DELETE /api/bids/:id)
  const handleCancelBid = async (bidId) => {
    if (!window.confirm('Bạn có chắc chắn muốn rút lại lượt đặt giá này?')) return;
    setMessage('');
    setError('');

    try {
      const res = await fetch(`${API_URL}/bids/${bidId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Không thể rút lượt đặt giá');

      setMessage(data.message || 'Đã rút lượt đặt giá!');
      await fetchProductAndBids(true);

      if (data.data?.currentPrice !== undefined) {
        const step = product?.bidStep || 1000;
        setBidAmount(data.data.currentPrice + step);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', marginTop: '50px' }}>Đang tải thông tin phiên đấu giá...</div>;
  }

  if (!product) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card" style={{ maxWidth: '600px', textAlign: 'center' }}>
          <p style={{ marginBottom: '16px' }}>Không tìm thấy thông tin sản phẩm.</p>
          <button onClick={() => navigate(-1)} className="btn-primary">
            ← Quay lại
          </button>
        </div>
      </div>
    );
  }

  const currentPrice = product.currentPrice ?? product.startingPrice;
  const bidStep = product.bidStep || 1000;
  const minValidBid = currentPrice + bidStep;
  const marketPrice = product.marketPrice || 0;
  const discountPercent =
    marketPrice > currentPrice && currentPrice > 0
      ? Math.round((1 - currentPrice / marketPrice) * 100)
      : 0;

  const currentUserId = user?._id || user?.id;
  const sellerId = product.sellerId?._id || product.sellerId;
  const isOwner = currentUserId && sellerId && currentUserId.toString() === sellerId.toString();
  const isPending = product.status === 'pending';

  return (
    <div className="auth-wrapper" style={{ alignItems: 'flex-start', paddingTop: '24px' }}>
      <div className="auth-card" style={{ maxWidth: '820px', width: '100%', textAlign: 'left' }}>
        <button
          onClick={() => navigate(-1)}
          style={{ marginBottom: '16px', padding: '6px 12px', cursor: 'pointer' }}
        >
          ← Quay lại
        </button>

        {message && <div className="success-msg">{message}</div>}
        {error && <div className="error-msg">{error}</div>}

        {/* Khối thông tin sản phẩm đồ cũ */}
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', marginBottom: '24px' }}>
          <img
            src={getProductImageUrl(product, 'https://placehold.co/300x300?text=Do+Cu')}
            alt={product.name}
            style={{
              width: '260px',
              height: '260px',
              objectFit: 'cover',
              borderRadius: '8px',
              border: '1px solid #ddd',
            }}
          />

          <div style={{ flex: 1, minWidth: '260px' }}>
            <h2 style={{ color: '#b71c1c', marginBottom: '10px' }}>{product.name}</h2>
            <p style={{ marginBottom: '8px', color: '#666' }}>
              <strong>Người đăng bán:</strong> {product.sellerId?.fullName || 'Thành viên chợ đồ cũ'}
            </p>
            <p style={{ marginBottom: '8px' }}>
              <strong>Danh mục:</strong>{' '}
              {product.categoryId?.name
                ? `${product.categoryId.icon || '📦'} ${product.categoryId.name}`
                : 'Chưa phân loại'}
            </p>
            <p style={{ marginBottom: '8px' }}>
              <strong>Mô tả tình trạng:</strong> {product.description}
            </p>
            <p style={{ marginBottom: '8px' }}>
              <strong>Giá khởi điểm:</strong> {product.startingPrice?.toLocaleString('vi-VN')} VNĐ
            </p>
            {marketPrice > 0 && (
              <p style={{ marginBottom: '8px' }}>
                <strong>Giá thị trường:</strong>{' '}
                <span style={{ textDecoration: 'line-through', color: '#94a3b8' }}>
                  {marketPrice.toLocaleString('vi-VN')} VNĐ
                </span>{' '}
                {discountPercent > 0 && (
                  <span
                    style={{
                      marginLeft: '6px',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: '#fee2e2',
                      color: '#b91c1c',
                      fontSize: '12px',
                      fontWeight: '800',
                    }}
                  >
                    Tiết kiệm {discountPercent}%
                  </span>
                )}
              </p>
            )}
            <p style={{ marginBottom: '8px' }}>
              <strong>Bước giá tối thiểu:</strong> {bidStep.toLocaleString('vi-VN')} VNĐ
            </p>
            <p style={{ marginBottom: '10px', fontSize: '18px', color: '#047857' }}>
              <strong>Giá cao nhất hiện tại:</strong> {currentPrice?.toLocaleString('vi-VN')} VNĐ
            </p>

            <CountdownTimer endTime={product.endTime} onExpire={() => setIsExpired(true)} />
          </div>
        </div>

        {/* Khối form đặt giá */}
        <div
          style={{
            padding: '16px',
            backgroundColor: '#f9fafb',
            borderRadius: '8px',
            border: '1px solid #e5e7eb',
            marginBottom: '24px',
          }}
        >
          {isPending ? (
            <p style={{ color: '#b45309', fontWeight: '600', textAlign: 'center' }}>
              Sản phẩm đang chờ duyệt (pending), chưa mở phiên đấu giá.
            </p>
          ) : isExpired ? (
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontWeight: 'bold', color: '#374151', marginBottom: '6px' }}>
                Phiên đấu giá đã khép lại
              </p>
              <p style={{ fontSize: '14px', color: '#666' }}>
                {bids.length > 0
                  ? `Người chiến thắng: ${bids[0].bidderId?.fullName} với mức giá ${bids[0].bidAmount.toLocaleString('vi-VN')} VNĐ`
                  : 'Không có lượt trả giá nào cho sản phẩm này.'}
              </p>
            </div>
          ) : !accessToken ? (
            <div style={{ textAlign: 'center' }}>
              <p style={{ marginBottom: '12px', color: '#666' }}>
                Vui lòng đăng nhập để tham gia đấu giá món đồ cũ này.
              </p>
              <Link
                to="/login"
                className="btn-primary"
                style={{ display: 'inline-block', textDecoration: 'none', width: 'auto', padding: '10px 24px' }}
              >
                Đăng nhập ngay
              </Link>
            </div>
          ) : isOwner ? (
            <p style={{ color: '#b45309', fontWeight: '600', textAlign: 'center' }}>
              Bạn là chủ món đồ này nên không thể tự đặt giá.
            </p>
          ) : (
            <form onSubmit={handlePlaceBid}>
              <div className="form-group">
                <label>
                  Nhập mức giá muốn đặt (Tối thiểu {minValidBid.toLocaleString('vi-VN')} VNĐ)
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="number"
                    min={minValidBid}
                    step="1000"
                    required
                    placeholder={`Nhập >= ${minValidBid}`}
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setBidAmount(minValidBid)}
                    style={{
                      padding: '0 14px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      borderRadius: '6px',
                      border: '1px solid #ccc',
                      backgroundColor: '#fff',
                      fontWeight: '600',
                    }}
                  >
                    +{bidStep.toLocaleString('vi-VN')}đ
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label>Ghi chú thương lượng (Không bắt buộc)</label>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="VD: Giao dịch trực tiếp tại Hà Đông, kiểm tra máy tận nơi..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Đang gửi lượt đặt giá...' : 'Xác nhận Đặt Giá'}
              </button>
            </form>
          )}
        </div>

        {/* Bảng lịch sử các lượt đặt giá */}
        <div>
          <h3 style={{ marginBottom: '12px', color: '#333' }}>
            Lịch sử trả giá ({bids.length} lượt)
          </h3>

          {bids.length === 0 ? (
            <p style={{ color: '#666', fontSize: '14px' }}>
              Chưa có lượt đặt giá nào. Hãy là người đầu tiên trả giá cho món đồ này!
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f3f4f6', borderBottom: '1px solid #ddd' }}>
                    <th style={{ padding: '10px', textAlign: 'left' }}>Người trả giá</th>
                    <th style={{ padding: '10px', textAlign: 'left' }}>Số tiền đặt</th>
                    <th style={{ padding: '10px', textAlign: 'left' }}>Ghi chú</th>
                    <th style={{ padding: '10px', textAlign: 'left' }}>Thời gian</th>
                    <th style={{ padding: '10px', textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {bids.map((bid, index) => {
                    const isMyBid =
                      currentUserId &&
                      (bid.bidderId?._id || bid.bidderId)?.toString() === currentUserId.toString();

                    return (
                      <tr
                        key={bid._id}
                        style={{
                          borderBottom: '1px solid #eee',
                          backgroundColor: index === 0 ? '#fffbeb' : 'transparent',
                        }}
                      >
                        <td style={{ padding: '10px', fontWeight: '500' }}>
                          {bid.bidderId?.fullName || 'Người dùng'}
                          {index === 0 && (
                            <span
                              style={{
                                marginLeft: '6px',
                                padding: '2px 6px',
                                fontSize: '11px',
                                backgroundColor: '#b71c1c',
                                color: '#fff',
                                borderRadius: '4px',
                              }}
                            >
                              Dẫn đầu
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '10px', fontWeight: 'bold', color: '#047857' }}>
                          {bid.bidAmount.toLocaleString('vi-VN')} VNĐ
                        </td>
                        <td style={{ padding: '10px' }}>
                          {editingBidId === bid._id ? (
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <input
                                type="text"
                                value={editNoteText}
                                onChange={(e) => setEditNoteText(e.target.value)}
                                style={{ padding: '4px 6px', fontSize: '12px' }}
                              />
                              <button
                                type="button"
                                onClick={() => handleUpdateNote(bid._id)}
                                style={{ padding: '4px 8px', fontSize: '12px', cursor: 'pointer' }}
                              >
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingBidId(null)}
                                style={{ padding: '4px 8px', fontSize: '12px', cursor: 'pointer' }}
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            bid.note || <span style={{ color: '#999' }}>—</span>
                          )}
                        </td>
                        <td style={{ padding: '10px', fontSize: '12px', color: '#666' }}>
                          {new Date(bid.createdAt).toLocaleString('vi-VN')}
                        </td>
                        <td style={{ padding: '10px', textAlign: 'right' }}>
                          {isMyBid && !isExpired && (
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBidId(bid._id);
                                  setEditNoteText(bid.note || '');
                                }}
                                style={{
                                  padding: '4px 8px',
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                  borderRadius: '4px',
                                  border: '1px solid #ccc',
                                  backgroundColor: '#fff',
                                }}
                              >
                                Sửa ghi chú
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelBid(bid._id)}
                                className="btn-danger"
                                style={{ padding: '4px 8px', fontSize: '12px', width: 'auto' }}
                              >
                                Rút giá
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
          )}
        </div>

        {related.length > 0 && (
          <div style={{ marginTop: '28px' }}>
            <h3 style={{ marginBottom: '12px', color: '#333' }}>
              Cùng danh mục {product.categoryId?.name ? `“${product.categoryId.name}”` : ''}
            </h3>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
                gap: '12px',
              }}
            >
              {related.map((item) => (
                <Link
                  key={item._id}
                  to={`/products/${item._id}`}
                  style={{
                    textDecoration: 'none',
                    color: 'inherit',
                    border: '1px solid #eee',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    background: '#fff',
                  }}
                >
                  <img
                    src={getProductImageUrl(item, 'https://placehold.co/200x140?text=Do+Cu')}
                    alt={item.name}
                    style={{ width: '100%', height: '110px', objectFit: 'cover', backgroundColor: '#f3f4f6' }}
                  />
                  <div style={{ padding: '9px' }}>
                    <strong
                      style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        fontSize: '13px',
                        color: '#1f2937',
                        minHeight: '36px',
                      }}
                    >
                      {item.name}
                    </strong>
                    <span style={{ display: 'block', marginTop: '6px', color: '#b91c1c', fontWeight: 'bold', fontSize: '13px' }}>
                      {(item.currentPrice ?? item.startingPrice)?.toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductDetail;