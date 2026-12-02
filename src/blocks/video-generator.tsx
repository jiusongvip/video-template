import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, Play } from 'lucide-react';
import { toast } from 'sonner';

import { useSession } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';
import { apiGet, apiPost } from '@/lib/api-client';
import {
  ImageUploader,
  type ImageUploaderValue,
} from '@/components/image-uploader';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { videoSite } from '@/content/video/config';
import { getVideoTemplate, videoTemplates } from '@/content/video/templates';

type VideoTask = {
  id: string;
  status: string;
  taskInfo?: string;
  taskResult?: string;
};

function videoFromTask(task: VideoTask): string | undefined {
  try {
    const info = JSON.parse(task.taskInfo || '{}');
    if (info.videos?.[0]?.videoUrl) return info.videos[0].videoUrl;
  } catch {}
  try {
    const res = JSON.parse(task.taskResult || '{}');
    if (res.videos?.[0]?.videoUrl) return res.videos[0].videoUrl;
    if (res.videoUrl) return res.videoUrl;
  } catch {}
  return undefined;
}

export function VideoGenerator() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  // The generation ledger holds one unit per purchased video; the UI only
  // ever calls this "videos available".
  const balanceQuery = useQuery({
    queryKey: ['video-balance'],
    queryFn: () => apiGet<{ balance: number }>('/api/credits'),
    enabled: !!session?.user,
  });
  const balance = balanceQuery.data?.balance ?? 0;
  const [templateSlug, setTemplateSlug] = useState(videoTemplates[0].slug);
  const [aspectRatio, setAspectRatio] = useState<string>(
    videoSite.defaultAspectRatio
  );
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [imagesUploading, setImagesUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState<string>();
  const [isMockDemo, setIsMockDemo] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('template');
    if (t && getVideoTemplate(t)) {
      setTemplateSlug(t);
    }
  }, []);

  function selectTemplate(slug: string) {
    setTemplateSlug(slug);
  }

  function handleImagesChange(items: ImageUploaderValue[]) {
    setReferenceImages(
      items
        .filter((item) => item.status === 'uploaded' && item.url)
        .map((item) => item.url as string)
    );
    setImagesUploading(items.some((item) => item.status === 'uploading'));
  }

  async function generate() {
    if (imagesUploading) {
      toast.error('Wait for the reference image to finish uploading');
      return;
    }
    setGenerating(true);
    setResultUrl(undefined);
    setProgress(8);
    const timer = window.setInterval(() => {
      setProgress((p) => Math.min(92, p + Math.random() * 18));
    }, 400);

    try {
      if (!session?.user) {
        // Public Mock demo — no login / payment needed to preview the flow
        await new Promise((r) => setTimeout(r, 2200));
        window.clearInterval(timer);
        setProgress(100);
        setResultUrl(videoSite.mockVideoUrl);
        setIsMockDemo(true);
        setGenerating(false);
        toast.success(
          'Mock video ready (demo mode — sign in to save it to My Videos)'
        );
        return;
      }
      const res = await apiPost<{ taskId: string }>('/api/video/generate', {
        template: templateSlug,
        aspectRatio,
        referenceImages,
      });
      // Poll once / twice — mock completes instantly server-side
      for (let i = 0; i < 10; i++) {
        const task = await apiGet<VideoTask>(`/api/video/tasks/${res.taskId}`);
        if (task.status === 'success') {
          window.clearInterval(timer);
          setProgress(100);
          setResultUrl(videoFromTask(task) || videoSite.mockVideoUrl);
          setIsMockDemo(false);
          setGenerating(false);
          queryClient.invalidateQueries({ queryKey: ['video-balance'] });
          toast.success('Mock video ready');
          return;
        }
        if (task.status === 'failed' || task.status === 'canceled') {
          throw new Error('Generation failed. Your video was returned.');
        }
        await new Promise((r) => setTimeout(r, 800));
      }
      throw new Error('Still processing — check My Videos later.');
    } catch (e: any) {
      window.clearInterval(timer);
      setGenerating(false);
      setProgress(0);
      if (e?.message === 'Insufficient credits') {
        toast.error('No videos available — buy a video on Pricing.');
        window.location.href = '/pricing';
        return;
      }
      toast.error(e?.message || 'Unable to generate');
    }
  }

  const selected = getVideoTemplate(templateSlug);
  const imageLimit = videoSite.referenceImageLimit;
  const imageHint =
    imageLimit > 1
      ? `Optional — up to ${imageLimit} reference images (product, character or scene).`
      : 'Optional — one reference image (product, character or scene).';

  return (
    <section id="create" className="bg-muted/40 px-4 py-16 sm:py-20">
      <div className="bg-background mx-auto max-w-5xl rounded-3xl border p-6 sm:p-10">
        <h2 className="font-serif text-4xl tracking-tight">
          Create your video
        </h2>
        <p className="text-muted-foreground mt-3">
          One video, ${videoSite.priceUsd} · Default{' '}
          {videoSite.defaultAspectRatio} · Mock provider
          {!session?.user ? ' · Demo runs without sign-in' : ''}
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="bg-muted/20 flex h-full flex-col rounded-2xl border p-5">
              <Label>1. Add a reference image</Label>
              <p className="text-muted-foreground mt-1 text-xs">{imageHint}</p>
              <ImageUploader
                className="mt-3"
                size="fill"
                allowMultiple={imageLimit > 1}
                maxImages={imageLimit}
                maxSizeMB={videoSite.uploadMaxMb}
                onChange={handleImagesChange}
              />
              <ul className="text-muted-foreground mt-4 space-y-1 text-xs">
                <li>Clear, front-facing photo</li>
                <li>Product, character or scene</li>
                <li>JPG, PNG or WebP up to {videoSite.uploadMaxMb}MB</li>
              </ul>
              {!session?.user ? (
                <p className="text-muted-foreground mt-3 text-xs">
                  Demo mode: the mock preview is a sample clip. Sign in to
                  generate and save a task with your image.
                </p>
              ) : null}
              <div className="mt-auto pt-5">
                <Label>Aspect ratio</Label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {videoSite.supportedAspectRatios.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAspectRatio(r)}
                      className={`rounded-full border px-4 py-2 text-sm ${aspectRatio === r ? 'bg-foreground text-background' : ''}`}
                    >
                      {r}
                      {r === '16:9' ? ' (default)' : ''}
                    </button>
                  ))}
                </div>
                <Button
                  onClick={generate}
                  disabled={generating || imagesUploading}
                  className="mt-5 w-full"
                >
                  {imagesUploading
                    ? 'Uploading image…'
                    : generating
                      ? 'Generating…'
                      : 'Generate video'}
                </Button>
                {session?.user ? (
                  <p className="text-muted-foreground mt-2 text-center text-xs">
                    {balanceQuery.isPending ? (
                      'Checking your videos…'
                    ) : balance > 0 ? (
                      `${balance} video${balance === 1 ? '' : 's'} available`
                    ) : (
                      <>
                        No videos available.{' '}
                        <Link
                          href="/pricing"
                          className="underline underline-offset-4"
                        >
                          Buy a video
                        </Link>
                      </>
                    )}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex h-full flex-col lg:col-span-3">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
              {resultUrl ? (
                <video
                  src={resultUrl}
                  poster={selected?.poster}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="size-full object-cover"
                />
              ) : generating ? (
                <div className="flex size-full flex-col items-center justify-center gap-3 text-white">
                  <LoaderCircle className="size-8 animate-spin" />
                  <p className="text-sm">
                    Generating mock video… {Math.round(progress)}%
                  </p>
                  <div className="h-2 w-56 overflow-hidden rounded bg-white/20">
                    <div
                      className="h-full bg-white transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-2 text-white">
                  <Play className="size-10" />
                  <p className="text-sm opacity-80">
                    16:9 preview — your video will appear here
                  </p>
                  {selected ? (
                    <p className="text-xs opacity-60">
                      {selected.name} · {selected.durationSeconds}s
                    </p>
                  ) : null}
                </div>
              )}
            </div>
            {isMockDemo && resultUrl ? (
              <p className="mt-2 text-xs opacity-60">
                Demo mock — sample MP4, not an AI result.
              </p>
            ) : null}

            {/* Template picker: only meaningful when the library has more
                than one template. A single-template vertical hides it. */}
            {videoTemplates.length > 1 ? (
              <div className="mt-5">
                <Label>Template</Label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {videoTemplates.map((t) => (
                    <button
                      key={t.slug}
                      type="button"
                      onClick={() => selectTemplate(t.slug)}
                      className={`rounded-full border px-4 py-2 text-sm ${templateSlug === t.slug ? 'bg-foreground text-background' : ''}`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <p className="text-muted-foreground mt-auto pt-5 text-xs">
              The template prompt is applied automatically — no prompt editing
              needed.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
