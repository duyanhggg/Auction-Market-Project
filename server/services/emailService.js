const nodemailer = require('nodemailer');
const { AppError } = require('../middlewares/errorMiddleware');

let transporter;

const getEmailConfig = () => {
  const user = process.env.GMAIL_USER?.trim();
  const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '');

  if (!user || !password) {
    throw new AppError(
      'Email chưa được cấu hình. Hãy thêm GMAIL_USER và GMAIL_APP_PASSWORD.',
      503
    );
  }

  return { user, password };
};

const getTransporter = () => {
  const config = getEmailConfig();

  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: config.user,
        pass: config.password,
      },
    });
  }

  return { transporter, from: { name: 'Đấu Giá Đồ Cũ', address: config.user } };
};

const escapeHtml = (value) =>
  String(value || '').replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });

const sendCode = async ({ to, code, fullName, subject, purpose }) => {
  const { transporter: mailer, from } = getTransporter();
  const safeName = escapeHtml(fullName);
  const isVerification = purpose === 'email-verification';
  const instruction = isVerification
    ? 'Nhập mã này để xác thực địa chỉ email và hoàn tất đăng ký.'
    : 'Nhập mã này để đặt lại mật khẩu của bạn.';

  try {
    await mailer.sendMail({
      from,
      to,
      subject,
      text: `Xin chào ${fullName}, mã xác thực của bạn là ${code}. Mã có hiệu lực trong 10 phút.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1f2937">
        <h2>Xin chào ${safeName}</h2>
        <p>${instruction}</p>
        <p style="font-size:30px;font-weight:700;letter-spacing:8px;color:#991b1b">${code}</p>
        <p>Mã có hiệu lực trong 10 phút. Nếu bạn không yêu cầu mã này, hãy bỏ qua email.</p>
      </div>`,
    });
  } catch (error) {
    console.error('Gmail message delivery failed:', error.message);
    throw new AppError(
      'Không gửi được email. Hãy kiểm tra Gmail App Password và thử lại.',
      503
    );
  }
};

const sendVerificationCode = ({ to, code, fullName }) =>
  sendCode({
    to,
    code,
    fullName,
    subject: 'Mã xác thực tài khoản Đấu Giá Đồ Cũ',
    purpose: 'email-verification',
  });

const sendPasswordResetCode = ({ to, code, fullName }) =>
  sendCode({
    to,
    code,
    fullName,
    subject: 'Mã đặt lại mật khẩu Đấu Giá Đồ Cũ',
    purpose: 'password-reset',
  });

module.exports = {
  assertConfigured: getEmailConfig,
  sendVerificationCode,
  sendPasswordResetCode,
}; 

