import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../lib/api';

const AUTH_URL = `${API_URL}/auth`;

const Login = () => {
  const [formData, setFormData] = useState({
    identifier: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [canResendVerification, setCanResendVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const { loginSuccess } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setCanResendVerification(false);
    setSubmitting(true);

    try {
      const response = await fetch(`${AUTH_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        setCanResendVerification(
          response.status === 403 && formData.identifier.includes('@')
        );
        throw new Error(data.message || 'Đăng nhập thất bại.');
      }

      loginSuccess(data.user, data.accessToken);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmail = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      const response = await fetch(`${AUTH_URL}/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: formData.identifier,
          code: verificationCode,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Không thể xác thực email.');
      }

      loginSuccess(data.user, data.accessToken);
      navigate('/dashboard');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    setMessage('');
    setResending(true);

    try {
      const response = await fetch(`${AUTH_URL}/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formData.identifier }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Không thể gửi lại mã xác thực.');
      }
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <h2>Đăng Nhập Chợ Đồ Cũ</h2>
        {error && <div className="error-msg">{error}</div>}
        {message && <div className="success-msg" role="status">{message}</div>}
        {canResendVerification && (
          <>
            <form onSubmit={handleVerifyEmail}>
              <div className="form-group">
                <label htmlFor="login-verification-code">Mã xác thực email</label>
                <input
                  id="login-verification-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={verificationCode}
                  onChange={(event) =>
                    setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="Nhập mã 6 chữ số"
                />
              </div>
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Đang xác thực...' : 'Xác thực email'}
              </button>
            </form>
            <button
              type="button"
              className="auth-secondary-button"
              onClick={handleResendVerification}
              disabled={resending}
            >
              {resending ? 'Đang gửi lại...' : 'Gửi lại mã xác thực email'}
            </button>
          </>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login-identifier">Tên đăng nhập hoặc email</label>
            <input
              id="login-identifier"
              type="text"
              name="identifier"
              required
              autoComplete="username"
              placeholder="Nhập tên đăng nhập hoặc email"
              value={formData.identifier}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Mật khẩu</label>
            <input
              id="login-password"
              type="password"
              name="password"
              required
              autoComplete="current-password"
              placeholder="Tối thiểu 6 ký tự"
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Đang xử lý...' : 'Đăng nhập'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '14px', fontSize: '14px' }}>
          <Link to="/forgot-password" style={{ color: '#b91c1c', fontWeight: '600' }}>
            Quên mật khẩu?
          </Link>
        </p>

        <p style={{ textAlign: 'center', marginTop: '16px', fontSize: '14px' }}>
          Chưa có tài khoản?{' '}
          <Link to="/register" style={{ color: '#d32f2f', fontWeight: '600' }}>
            Đăng ký tại đây
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;

