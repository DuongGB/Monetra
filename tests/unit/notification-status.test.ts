import { describe, expect, it } from 'vitest';
import { getNotificationStatusView } from '@/features/notifications/status-view';
import { getNativeNotificationUnavailableReason } from '../../apps/mobile/src/notification-availability';

describe('notification enablement visibility', () => {
  it.each(['prompt', 'disabled'] as const)('shows a definite off state for %s', status => {
    expect(getNotificationStatusView(status).label).toBe('Đang tắt');
  });
  it('distinguishes enabled, blocked and unknown instead of calling errors disabled', () => {
    expect(getNotificationStatusView('enabled').label).toBe('Đang bật');
    expect(getNotificationStatusView('denied').label).toBe('Đã chặn quyền');
    expect(getNotificationStatusView('unavailable').label).toBe('Chưa xác định');
    expect(getNotificationStatusView(null).label).toBe('Đang kiểm tra…');
  });
  it('explains why Expo Go cannot enable push instead of asking users to retry later', () => {
    const view = getNotificationStatusView('unavailable', 'expo-go');
    expect(view.label).toBe('Chưa bật');
    expect(view.description).toContain('Expo Go không hỗ trợ thông báo đẩy');
    expect(view.description).toContain('bản phát triển');
    expect(view.enableLabel).toBe('Không thể bật trong Expo Go');
  });
  it('reports the actual native blocker, checking Expo Go before missing configuration', () => {
    expect(getNativeNotificationUnavailableReason({ expoGo: true, physicalDevice: true, platform: 'android', projectId: undefined })).toBe('expo-go');
    expect(getNativeNotificationUnavailableReason({ expoGo: false, physicalDevice: true, platform: 'android', projectId: undefined })).toBe('missing-project');
    expect(getNativeNotificationUnavailableReason({ expoGo: false, physicalDevice: false, platform: 'ios', projectId: 'configured' })).toBe('unsupported-device');
    expect(getNativeNotificationUnavailableReason({ expoGo: false, physicalDevice: true, platform: 'ios', projectId: 'configured' })).toBeNull();
  });
});
