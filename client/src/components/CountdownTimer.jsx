import { useState, useEffect } from 'react';

const CountdownTimer = ({ endTime, onExpire }) => {
  const calculateTimeLeft = () => {
    const diff = new Date(endTime).getTime() - Date.now();
    if (diff <= 0) {
      return { total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    return {
      total: diff,
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((diff / 1000 / 60) % 60),
      seconds: Math.floor((diff / 1000) % 60),
    };
  };

  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft);

  useEffect(() => {
    if (!endTime) return;
    const initial = calculateTimeLeft();
    setTimeLeft(initial);

    if (initial.total <= 0) {
      onExpire?.();
      return;
    }

    const timer = setInterval(() => {
      const updated = calculateTimeLeft();
      setTimeLeft(updated);
      if (updated.total <= 0) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [endTime]);

  if (timeLeft.total <= 0) {
    return (
      <div
        style={{
          padding: '10px 14px',
          backgroundColor: '#f3f4f6',
          color: '#4b5563',
          borderRadius: '6px',
          fontWeight: 'bold',
          marginTop: '10px',
        }}
      >
        ⏹ Phiên đấu giá đã kết thúc
      </div>
    );
  }

  const isUrgent = timeLeft.total < 5 * 60 * 1000;
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div
      style={{
        padding: '10px 14px',
        backgroundColor: isUrgent ? '#fef2f2' : '#fffbeb',
        border: `1px solid ${isUrgent ? '#fecaca' : '#fde68a'}`,
        color: isUrgent ? '#b71c1c' : '#92400e',
        borderRadius: '6px',
        marginTop: '10px',
      }}
    >
      <div style={{ fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
        {isUrgent ? '🔥 SẮP HẾT GIỜ ĐẤU GIÁ!' : '⏳ THỜI GIAN CÒN LẠI'}
      </div>
      <div style={{ fontSize: '20px', fontWeight: 'bold', fontFamily: 'monospace' }}>
        {timeLeft.days > 0 && `${timeLeft.days} ngày `}
        {pad(timeLeft.hours)}:{pad(timeLeft.minutes)}:{pad(timeLeft.seconds)}
      </div>
    </div>
  );
};

export default CountdownTimer;