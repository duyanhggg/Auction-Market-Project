import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../lib/api';

const AUCTION_DURATION_DAYS = 5;

const toDateTimeLocal = (date) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const getDefaultEndTime = () => {
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + AUCTION_DURATION_DAYS);
  return toDateTimeLocal(endDate);
};

export default function CreateProduct() {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    description: '',
    startingPrice: '',
    marketPrice: '',
    bidStep: '',
    endTime: getDefaultEndTime(),
  });
  const [categories, setCategories] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [minDateTime] = useState(() =>
    toDateTimeLocal(new Date(Date.now() + 60000))
  );

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const response = await fetch(`${API_URL}/categories`);
        const data = await response.json();
        if (response.ok) setCategories(data.data || []);
      } catch {
        setCategories([]);
      }
    };
    loadCategories();
  }, []);

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const handleChange = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setError('Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP');
      event.target.value = '';
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Ảnh không được lớn hơn 4MB');
      event.target.value = '';
      return;
    }

    setError('');
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!imageFile) throw new Error('Vui lòng chọn ảnh sản phẩm');

      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value === '' || value === undefined || value === null) return;
        formData.append(key, value);
      });
      formData.append('image', imageFile);

      const response = await fetch(`${API_URL}/products`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Đăng bán thất bại');
      navigate(`/products/${data.data._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-page">
      <form onSubmit={handleSubmit} className="create-shell">
        <header className="create-heading">
          <span className="create-kicker">Đăng bán món đồ</span>
          <h1>Tạo phiên đấu giá mới</h1>
          <p>Điền đầy đủ thông tin để người mua dễ dàng đánh giá sản phẩm.</p>
        </header>

        {error && <div className="error-msg create-error">{error}</div>}

        <div className="create-grid">
          <section className="create-section">
            <h2>Thông tin sản phẩm</h2>
            <div className="form-field">
              <label htmlFor="name">Tên sản phẩm *</label>
              <input id="name" type="text" name="name" placeholder="Ví dụ: Xe đạp Giant Escape 2"
                value={form.name} onChange={handleChange} maxLength={120} required />
            </div>

            <div className="form-field">
              <label htmlFor="categoryId">Danh mục sản phẩm *</label>
              <select id="categoryId" name="categoryId" value={form.categoryId}
                onChange={handleChange} required>
                <option value="">-- Chọn danh mục phù hợp --</option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.icon} {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="description">Mô tả tình trạng *</label>
              <textarea id="description" name="description" rows="6"
                placeholder="Nêu tình trạng, chất liệu, năm sử dụng, phụ kiện đi kèm..."
                value={form.description} onChange={handleChange} maxLength={2000} required />
            </div>

            <div className="field-row">
              <div className="form-field">
                <label htmlFor="startingPrice">Giá khởi điểm (VNĐ) *</label>
                <input id="startingPrice" type="number" name="startingPrice" min="0" step="1000"
                  placeholder="500000" value={form.startingPrice} onChange={handleChange} required />
              </div>
              <div className="form-field">
                <label htmlFor="marketPrice">Giá thị trường (VNĐ)</label>
                <input id="marketPrice" type="number" name="marketPrice" min="0" step="1000"
                  placeholder="Không bắt buộc - dùng để gắn nhãn Giá tốt"
                  value={form.marketPrice} onChange={handleChange} />
              </div>
            </div>

            <div className="field-row">
              <div className="form-field">
                <label htmlFor="bidStep">Bước giá (VNĐ) *</label>
                <input id="bidStep" type="number" name="bidStep" min="1000" step="1000"
                  placeholder="50000" value={form.bidStep} onChange={handleChange} required />
              </div>
              <div className="form-field">
                <label htmlFor="endTime">Thời gian kết thúc *</label>
                <input id="endTime" type="datetime-local" name="endTime" min={minDateTime}
                  value={form.endTime} onChange={handleChange} required />
                <small className="field-hint">Phiên đấu giá mặc định kéo dài 5 ngày kể từ khi đăng bán.</small>
              </div>
            </div>
          </section>

          <aside className="create-section create-media">
            <h2>Ảnh sản phẩm</h2>
            <label className={`image-upload ${imagePreview ? 'has-preview' : ''}`}>
              {imagePreview ? (
                <img src={imagePreview} alt="Xem trước ảnh sản phẩm" />
              ) : (
                <span className="upload-placeholder">
                  <span className="upload-icon" aria-hidden="true">+</span>
                  <strong>Chọn ảnh từ thiết bị</strong>
                  <small>JPG, JPEG, PNG hoặc WEBP - tối đa 4MB</small>
                </span>
              )}
              <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleImageChange} />
            </label>
          </aside>
        </div>

        <button type="submit" className="create-submit" disabled={loading}>
          {loading ? 'Đang đăng sản phẩm...' : 'Đăng bán ngay'}
        </button>
      </form>
    </div>
  );
}