import { createFileRoute } from '@tanstack/react-router';

import { AIMediaType } from '@/core/ai/types';
import { getAuth } from '@/core/auth';
import {
  AITaskStatus,
  createTask,
  updateTask,
} from '@/modules/ai-tasks/service';
import { respData, respErr } from '@/lib/resp';
import { videoSite, type VideoAspectRatio } from '@/content/video/config';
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

    // The template owns the prompt. The generator no longer exposes prompt
    // editing, so a client-supplied prompt is ignored server-side too.
    const prompt = template.prompt;
    const aspectRatio = videoSite.supportedAspectRatios.includes(
      body.aspectRatio
    )
      ? (body.aspectRatio as VideoAspectRatio)
      : videoSite.defaultAspectRatio;

    // Reference images are uploaded first through /api/storage/upload-image.
    // Accept only app-hosted upload paths or absolute http(s) URLs, cap the
    // count and length. The mock ignores them; a real provider receives them
    // in `options.referenceImages`. Never fetch these URLs from this server
    // without an allow-list — user-supplied URLs are an SSRF vector.
    const rawReferenceImages: unknown[] = Array.isArray(body.referenceImages)
      ? body.referenceImages
      : [];
    const referenceImages = rawReferenceImages
      .filter((url): url is string => typeof url === 'string')
      .map((url) => url.trim())
      .filter(
        (url) =>
          url.length > 0 &&
          url.length <= 2048 &&
          (url.startsWith('/uploads/') || /^https?:\/\//i.test(url))
      )
      .slice(0, videoSite.referenceImageLimit);

    const task = await createTask({
      userId: session.user.id,
      mediaType: AIMediaType.VIDEO,
      provider: videoSite.modelProvider,
      model: videoSite.modelName,
      prompt,
      // One purchased video = one internal generation unit.
      costCredits: videoSite.unitsPerVideo,
      options: {
        aspect_ratio: aspectRatio,
        templateSlug: template.slug,
        duration: template.durationSeconds,
        referenceImages,
      },
    });

    const mockResult = {
      videos: [
        {
          videoUrl: videoSite.mockVideoUrl,
          thumbnailUrl: referenceImages[0] || template.poster,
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

    return respData({
      taskId: task.id,
      status: 'success',
      mock: true,
      videoUrl: videoSite.mockVideoUrl,
    });
  } catch (error: any) {
    return respErr(error.message || 'Generation failed');
  }
}

export const Route = createFileRoute('/api/video/generate')({
  server: { handlers: { POST } },
});
