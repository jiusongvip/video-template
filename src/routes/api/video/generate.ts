import { createFileRoute } from '@tanstack/react-router';

import { AIMediaType } from '@/core/ai/types';
import { getAuth } from '@/core/auth';
import { AITaskStatus, createTask, updateTask } from '@/modules/ai-tasks/service';
import { respData, respErr } from '@/lib/resp';
import { videoSite } from '@/content/video/config';
import { getVideoTemplate } from '@/content/video/templates';

/**
 * Mock video generation.
 * To go live with a real provider, replace the mock block below with a
 * Kie / Fal / Replicate call (see src/core/ai) and keep the same task shape:
 * taskInfo / taskResult = { videos: [{ videoUrl, thumbnailUrl, duration }] }
 */
async function POST({ request }: { request: Request }) {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return respErr('Unauthorized');

    const body = await request.json().catch(() => ({}));
    const template = getVideoTemplate(body.template || '');
    if (!template) return respErr('Unknown video template');

    const prompt = typeof body.prompt === 'string' && body.prompt.trim() ? body.prompt.trim() : template.prompt;
    const aspectRatio = ['16:9', '9:16', '1:1'].includes(body.aspectRatio) ? body.aspectRatio : videoSite.defaultAspectRatio;

    const task = await createTask({
      userId: session.user.id,
      mediaType: AIMediaType.VIDEO,
      provider: videoSite.modelProvider,
      model: videoSite.modelName,
      prompt,
      costCredits: template.credits,
      options: { aspect_ratio: aspectRatio, templateSlug: template.slug, duration: template.durationSeconds },
    });

    const mockResult = {
      videos: [
        {
          videoUrl: videoSite.mockVideoUrl,
          thumbnailUrl: template.poster,
          duration: template.durationSeconds,
        },
      ],
    };

    await updateTask({
      taskId: task.id,
      status: AITaskStatus.SUCCESS,
      taskInfo: mockResult,
      taskResult: mockResult,
    });

    return respData({ taskId: task.id, status: 'success', mock: true, videoUrl: videoSite.mockVideoUrl });
  } catch (error: any) {
    return respErr(error.message || 'Generation failed');
  }
}

export const Route = createFileRoute('/api/video/generate')({
  server: { handlers: { POST } },
});
