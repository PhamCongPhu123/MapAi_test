export const PACKAGE_ID = 'danang';
export const CATEGORIES = [
  { id: 'all', label: 'Tất cả' }, { id: 'food', label: 'Ăn uống', color: '#EA580C' },
  { id: 'sightseeing', label: 'Tham quan', color: '#0284C7' },
  { id: 'entertainment', label: 'Vui chơi', color: '#7C3AED' },
];
export const DISTRICTS = ['Tất cả', 'Hải Châu', 'Sơn Trà', 'Ngũ Hành Sơn', 'Cẩm Lệ', 'Thanh Khê'];
export const VKU = {
  id: 'vku', name: 'Đại học Việt Hàn', lng: 108.25236025, lat: 15.9750405,
  aliases: ['VKU', 'Trường Đại học Việt Hàn', 'Đại học Công nghệ Thông tin và Truyền thông Việt Hàn',
    'Trường Đại học Công nghệ Thông tin và Truyền thông Việt Hàn'],
};
export const LANDMARKS = [
  { id: 'dragon-bridge', name: 'Cầu Rồng', lng: 108.2266, lat: 16.0611 },
  { id: 'airport', name: 'Sân bay Đà Nẵng', lng: 108.2027, lat: 16.0551 },
  { id: 'station', name: 'Ga Đà Nẵng', lng: 108.2093, lat: 16.0717 },
  { id: 'my-khe', name: 'Biển Mỹ Khê', lng: 108.2469, lat: 16.0615 },
  VKU,
];
export const CENTER = { lng: 108.224, lat: 16.061 };
export const SIMULATOR_KEY = 'mapai-offline-simulator';
export const categoryLabel = id => CATEGORIES.find(c => c.id === id)?.label || 'Địa điểm';
