import { useEffect, useState } from 'react';
import { LoaderCircle, Play } from 'lucide-react';
import { toast } from 'sonner';

import { useSession } from '@/core/auth/client';
import { apiGet, apiPost } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { videoSite } from '@/content/video/config';
import { videoTemplates, getVideoTemplate } from '@/content/video/templates';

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
  const [templateSlug, setTemplateSlug] = useState(videoTemplates[0].slug);
  const [prompt, setPrompt] = useState(videoTemplates[0].prompt);
  const [aspectRatio, setAspectRatio] = useState<string>(videoSite.defaultAspectRatio);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState<string>();
  const [isMockDemo, setIsMockDemo] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('template');
    if (t && getVideoTemplate(t)) {
      setTemplateSlug(t);
      setPrompt(getVideoTemplate(t)!.prompt);
    }
  }, []);

  function selectTemplate(slug: string) {
    setTemplateSlug(slug);
    const t = getVideoTemplate(slug);
    if (t) setPrompt(t.prompt);
  }

  async function generate() {
    setGenerating(true);
    setResultUrl(undefined);
    setProgress(8);
    const timer = window.setInterval(() => {
      setProgress((p) => Math.min(92, p + Math.random() * 18));
    }, 400);

    try {
      if (!session?.user) {
        // Public Mock demo — no login / credits needed to preview the flow
        await new Promise((r) => setTimeout(r, 2200));
        window.clearInterval(timer);
        setProgress(100);
        setResultUrl(videoSite.mockVideoUrl);
        setIsMockDemo(true);
        setGenerating(false);
        toast.success('Mock video ready (demo mode — sign in to save it to My Videos)');
        return;
      }
      const res = await apiPost<{ taskId: string }>('/api/video/generate', {
        template: templateSlug,
        prompt,
        aspectRatio,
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
          toast.success('Mock video ready');
          return;
        }
        if (task.status === 'failed' || task.status === 'canceled') {
          throw new Error('Generation failed. Credits were returned.');
        }
        await new Promise((r) => setTimeout(r, 800));
      }
      throw new Error('Still processing — check My Videos later.');
    } catch (e: any) {
      window.clearInterval(timer);
      setGenerating(false);
      setProgress(0);
      if (e?.message === 'Insufficient credits') {
        toast.error('Insufficient credits — get the video pack on Pricing.');
        window.location.href = '/pricing';
        return;
      }
      toast.error(e?.message || 'Unable to generate');
    }
  }

  const selected = getVideoTemplate(templateSlug);

  return (
    <section id="create" className="bg-muted/40 px-4 py-16 sm:py-20">
      <div className="bg-background mx-auto max-w-5xl rounded-3xl border p-6 sm:p-10">
        <h2 className="font-serif text-4xl tracking-tight">Create your video</h2>
        <p className="text-muted-foreground mt-3">
          One video, {videoSite.creditsPerVideo} credits · Default {videoSite.defaultAspectRatio} · Mock provider
          {!session?.user ? ' · Demo runs without sign-in' : ''}
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Label>1. Select a template</Label>
            <div className="mt-3 space-y-2">
              {videoTemplates.map((t) => (
                <button
                  key={t.slug}
                  type="button"
                  onClick={() => selectTemplate(t.slug)}
                  className={`w-full rounded-xl border p-3 text-left ${templateSlug === t.slug ? 'border-foreground bg-muted' : 'border-border'}`}
                >
                  <strong className="text-sm">{t.name}</strong>
                  <span className="text-muted-foreground block text-xs">{t.category} · {t.durationSeconds}s · {t.credits} credits</span>
                </button>
              ))}
            </div>
            <div className="mt-5">
              <Label>Aspect ratio</Label>
              <div className="mt-2 flex gap-2">
                {videoSite.supportedAspectRatios.map((r) => (
                  <button key={r} type="button" onClick={() => setAspectRatio(r)}
                    className={`rounded-full border px-4 py-2 text-sm ${aspectRatio === r ? 'bg-foreground text-background' : ''}`}>
                    {r}{r === '16:9' ? ' (default)' : ''}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-3">
            <Label htmlFor="video-prompt">2. Describe your video</Label>
            <textarea
              id="video-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={5}
              className="border-input bg-background mt-3 w-full rounded-xl border p-3 text-sm"
            />
            <div className="relative mt-5 aspect-video w-full overflow-hidden rounded-2xl bg-black">
              {resultUrl ? (
                <video src={resultUrl} poster={selected?.poster} controls autoPlay loop playsInline className="size-full object-cover" />
              ) : generating ? (
                <div className="flex size-full flex-col items-center justify-center gap-3 text-white">
                  <LoaderCircle className="size-8 animate-spin" />
                  <p className="text-sm">Generating mock video… {Math.round(progress)}%</p>
                  <div className="h-2 w-56 overflow-hidden rounded bg-white/20">
                    <div className="h-full bg-white transition-all" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-2 text-white">
                  <Play className="size-10" />
                  <p className="text-sm opacity-80">16:9 preview — your video will appear here</p>
                  {selected ? <p className="text-xs opacity-60">{selected.name} · {selected.durationSeconds}s</p> : null}
                </div>
              )}
            </div>
            {isMockDemo && resultUrl ? <p className="mt-2 text-xs opacity-60">Demo mock — sample MP4, not an AI result.</p> : null}
            <Button onClick={generate} disabled={generating} className="mt-5 w-full sm:w-auto">
              {generating ? 'Generating…' : `Generate video (${videoSite.creditsPerVideo} credits)`}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
