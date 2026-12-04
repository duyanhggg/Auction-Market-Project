const configuredApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const API_BASE_URL = configuredApiUrl.replace(/\/+$/, '');
export const API_URL = `${API_BASE_URL}/api`;

export const getProductImageUrl = (product, fallback = 'https://placehold.co/400x260?text=Do+Cu') => {
  const image = product?.imageUrl || product?.imgaeUrl;
  if (!image) return fallback;
  if (image.startsWith('/uploads/')) return `${API_BASE_URL}${image}`;
  return image;
};
