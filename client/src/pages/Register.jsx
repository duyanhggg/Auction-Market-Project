import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../lib/api';

const AUTH_URL = `${API_URL}/auth`;

const Register = () => {
  const [formData, setFormData] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    phone: '',
    address: '',
  });
  const [verificationEmail, setVerificationEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [stage, setStage] = useState('register');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const { loginSuccess } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData((previous) => ({ ...previous, [e.target.name]: e.target.value }));
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      const response = await fetch(`${AUTH_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Đăng ký thất bại');
      }

      setVerificationEmail(data.email || formData.email.trim().toLowerCase());
      setStage('verify');
      setMessage(data.message || 'Mã xác thực đã được gửi đến email của bạn.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      const response = await fetch(`${AUTH_URL}/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: verificationEmail, code: verificationCode }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Không thể xác thực email.');
      }

      loginSuccess(data.user, data.accessToken);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setMessage('');
    setResending(true);

    try {
      const response = await fetch(`${AUTH_URL}/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: verificationEmail }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Không thể gửi lại mã xác thực.');
      }

      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <h2>{stage === 'register' ? 'Đăng Ký Tài Khoản' : 'Xác Thực Email'}</h2>
        {error && <div className="error-msg">{error}</div>}
        {message && <div className="success-msg" role="status">{message}</div>}

        {stage === 'register' ? (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label htmlFor="register-name">Họ và tên</label>
              <input
                id="register-name"
                type="text"
                name="fullName"
                required
                autoComplete="name"
                placeholder="Nhập họ và tên"
                value={formData.fullName}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="register-username">Tên đăng nhập</label>
              <input
                id="register-username"
                type="text"
                name="username"
                required
                autoComplete="username"
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9_]+"
                title="Chỉ dùng chữ cái, số và dấu gạch dưới"
                placeholder="vd: nguyenvana"
                value={formData.username}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="register-email">Email Gmail</label>
              <input
                id="register-email"
                type="email"
                name="email"
                required
                autoComplete="email"
                placeholder="email@example.com"
                value={formData.email}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="register-password">Mật khẩu</label>
              <input
                id="register-password"
                type="password"
                name="password"
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="Tối thiểu 6 ký tự"
                value={formData.password}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="register-phone">Số điện thoại liên hệ</label>
              <input
                id="register-phone"
                type="text"
                name="phone"
                autoComplete="tel"
                placeholder="0912345678"
                value={formData.phone}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="register-address">Địa chỉ giao nhận</label>
              <input
                id="register-address"
                type="text"
                name="address"
                autoComplete="street-address"
                placeholder="Hà Nội"
                value={formData.address}
                onChange={handleChange}
              />
            </div>

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Đang gửi mã...' : 'Đăng ký và gửi mã'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify}>
            <p className="auth-description">
              Nhập mã 6 chữ số đã gửi tới <strong>{verificationEmail}</strong>.
            </p>
            <div className="form-group">
              <label htmlFor="verification-code">Mã xác thực</label>
              <input
                id="verification-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Nhập mã 6 chữ số"
              />
            </div>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Đang xác thực...' : 'Xác thực và tạo tài khoản'}
            </button>
            <button
              type="button"
              className="auth-secondary-button"
              onClick={handleResend}
              disabled={resending}
            >
              {resending ? 'Đang gửi lại...' : 'Gửi lại mã xác thực'}
            </button>
          </form>
        )}

        <p style={{ textAlign: 'center', marginTop: '16px', fontSize: '14px' }}>
          Đã có tài khoản?{' '}
          <Link to="/login" style={{ color: '#d32f2f', fontWeight: '600' }}>
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;

