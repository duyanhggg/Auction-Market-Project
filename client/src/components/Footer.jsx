export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="modern-footer">
      <div>
        <strong>Đấu Giá Đồ Cũ</strong>
        <span>© {year} - Nền tảng đấu giá đồ cũ minh bạch</span>
      </div>
      <p>Mua sắm thông minh · Giao dịch công bằng · Cộng đồng tin cậy</p>
    </footer>
  );
}