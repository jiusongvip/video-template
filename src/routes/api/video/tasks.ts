import { createFileRoute } from '@tanstack/react-router';

import { getAuth } from '@/core/auth';
import { getTasks } from '@/modules/ai-tasks/service';
import { respData, respErr } from '@/lib/resp';

async function GET({ request }: { request: Request }) {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return respErr('Unauthorized');
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(20, Math.max(1, Number(searchParams.get('limit') || 20)));
    const tasks = await getTasks({ userId: session.user.id, mediaType: 'video', page, limit });
    return respData({ items: tasks, page, limit });
  } catch (error: any) {
    return respErr(error.message || 'Unable to load videos');
  }
}

export const Route = createFileRoute('/api/video/tasks')({
  server: { handlers: { GET } },
});
