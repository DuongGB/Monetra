import { getMobileOverview, mobileJson, mobileRoute } from '@/features/mobile/api';

export function GET(request: Request) {
  return mobileRoute(request, async (userId) => mobileJson(await getMobileOverview(userId)));
}
