import { useState } from 'react';
import { Link } from 'react-router-dom';
import { API_URL } from '../lib/api';

const AUTH_URL = `${API_URL}/auth`;

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [stage, setStage] = useState('request');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      const endpoint = stage === 'request' ? 'forgot-password' : 'reset-password';
      const body =
        stage === 'request'
          ? { email }
          : { email, code, password };
      const response = await fetch(`${AUTH_URL}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Không thể thực hiện yêu cầu.');
      }

      if (stage === 'request') {
        setStage('reset');
      } else {
        setStage('complete');
      }
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      const response = await fetch(`${AUTH_URL}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Không thể gửi lại mã.');
      }
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <h2>
          {stage === 'request'
            ? 'Quên Mật Khẩu'
            : stage === 'reset'
              ? 'Đặt Lại Mật Khẩu'
              : 'Đã Cập Nhật Mật Khẩu'}
        </h2>
        {error && <div className="error-msg" role="alert">{error}</div>}
        {message && <div className="success-msg" role="status">{message}</div>}

        {stage === 'complete' ? (
          <p style={{ textAlign: 'center' }}>
            <Link to="/login" style={{ color: '#b91c1c', fontWeight: '700' }}>
              Quay lại đăng nhập
            </Link>
          </p>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="reset-email">Email tài khoản</label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                disabled={stage === 'reset'}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="email@example.com"
              />
            </div>

            {stage === 'reset' && (
              <>
                <div className="form-group">
                  <label htmlFor="reset-code">Mã xác thực</label>
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Nhập mã 6 chữ số"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="reset-password">Mật khẩu mới</label>
                  <input
                    id="reset-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                  />
                </div>
              </>
            )}

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting
                ? 'Đang xử lý...'
                : stage === 'request'
                  ? 'Gửi mã đặt lại'
                  : 'Đổi mật khẩu'}
            </button>
            {stage === 'reset' && (
              <button
                type="button"
                className="auth-secondary-button"
                onClick={handleResend}
                disabled={submitting}
              >
                Gửi lại mã
              </button>
            )}
          </form>
        )}

        {stage !== 'complete' && (
          <p style={{ textAlign: 'center', marginTop: '16px', fontSize: '14px' }}>
            <Link to="/login" style={{ color: '#b91c1c', fontWeight: '600' }}>
              Quay lại đăng nhập
            </Link>
          </p>
        )}
      </div>
    </div>
  );
};

export default ForgotPassword; 

