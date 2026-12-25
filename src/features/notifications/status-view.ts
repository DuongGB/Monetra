import type { DeviceStatus, NotificationUnavailableReason } from './contract';

const descriptions: Record<DeviceStatus, string> = {
  unsupported: 'Trình duyệt này chưa hỗ trợ. Hãy dùng bản cài đặt Monetra trên điện thoại hoặc trình duyệt hỗ trợ thông báo.',
  prompt: 'Bật để nhận tổng thu, tổng chi của ngày hôm qua và mức thay đổi so với ngày trước đó.',
  denied: 'Thông báo đang tắt vì quyền bị chặn. Mở cài đặt trình duyệt hoặc thiết bị để cho phép Monetra gửi thông báo.',
  disabled: 'Thiết bị này chưa nhận tổng kết hằng ngày.',
  enabled: 'Thiết bị này sẽ nhận tổng kết ngày hôm qua vào giờ đã chọn, kể cả khi bạn không mở Monetra.',
  unavailable: 'Chưa kiểm tra được trạng thái thông báo. Kiểm tra kết nối rồi thử lại.',
};
export function getNotificationStatusView(status: DeviceStatus | null, reason: NotificationUnavailableReason | null = null) {
  const enableLabel = 'Bật thông báo trên thiết bị này';
  if (status === 'unavailable' && reason === 'expo-go') return { label: 'Chưa bật', description: 'Expo Go không hỗ trợ thông báo đẩy. Để nhận tổng kết vào giờ đã chọn, hãy cài bản phát triển hoặc bản phát hành của Monetra.', enableLabel: 'Không thể bật trong Expo Go' };
  if (status === 'unavailable' && reason === 'missing-project') return { label: 'Chưa cấu hình', description: 'Bản cài Monetra này chưa được cấu hình thông báo đẩy. Cần cập nhật bản cài có hỗ trợ thông báo.', enableLabel: 'Bản cài chưa hỗ trợ thông báo' };
  if (status === 'unavailable' && (reason === 'unsupported-device' || reason === 'unsupported-platform')) return { label: 'Không được hỗ trợ', description: 'Thông báo đẩy cần bản cài Monetra trên điện thoại Android hoặc iPhone được hỗ trợ.', enableLabel: 'Thiết bị chưa hỗ trợ thông báo' };
  const labels: Record<DeviceStatus, string> = { enabled: 'Đang bật', prompt: 'Đang tắt', disabled: 'Đang tắt', denied: 'Đã chặn quyền', unsupported: 'Không được hỗ trợ', unavailable: 'Chưa xác định' };
  return { label: status ? labels[status] : 'Đang kiểm tra…', description: status ? descriptions[status] : 'Đang kiểm tra thông báo trên thiết bị này…', enableLabel };
}
