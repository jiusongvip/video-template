import { createFileRoute } from '@tanstack/react-router';

import { getAuth } from '@/core/auth';
import { findTask } from '@/modules/ai-tasks/service';
import { respData, respErr } from '@/lib/resp';

async function GET({ request, params }: { request: Request; params: { id: string } }) {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return respErr('Unauthorized');
    const task = await findTask(params.id);
    if (!task || task.userId !== session.user.id || task.mediaType !== 'video') {
      return respErr('Video task not found');
    }
    return respData(task);
  } catch (error: any) {
    return respErr(error.message || 'Unable to load video');
  }
}

export const Route = createFileRoute('/api/video/tasks/$id')({
  server: { handlers: { GET } },
});
