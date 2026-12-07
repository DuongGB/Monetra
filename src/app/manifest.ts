import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Monetra — Quản lý tài chính cá nhân',
    short_name: 'Monetra',
    description: 'Ghi chép chi tiêu, quản lý ví và phân tích dòng tiền cá nhân.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8f7f4',
    theme_color: '#14532d',
  };
}
