import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

import { useSession } from '@/core/auth/client';
import { useRouter } from '@/core/i18n/navigation';
import { apiGet } from '@/lib/api-client';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { videoSite } from '@/content/video/config';
import { videoTemplates } from '@/content/video/templates';

type VideoTask = {
  id: string;
  status: string;
  taskInfo?: string;
  taskResult?: string;
  options?: string;
  createdAt: string;
};

function videoFromTask(task: VideoTask) {
  try {
    const info = JSON.parse(task.taskInfo || '{}');
    if (info.videos?.[0]?.videoUrl) return info.videos[0].videoUrl as string;
  } catch {}
  try {
    const res = JSON.parse(task.taskResult || '{}');
    if (res.videos?.[0]?.videoUrl) return res.videos[0].videoUrl as string;
  } catch {}
  return undefined;
}

function templateName(task: VideoTask) {
  try {
    const slug = JSON.parse(task.options || '{}').templateSlug;
    return videoTemplates.find((t) => t.slug === slug)?.name;
  } catch {
    return undefined;
  }
}

function MyVideosPage() {
  const { data: session, isPending } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (!isPending && !session?.user)
      router.push('/sign-in?callbackUrl=%2Fmy-videos');
  }, [isPending, session?.user, router]);

  const videos = useQuery({
    queryKey: ['video-tasks'],
    queryFn: () => apiGet<{ items: VideoTask[] }>('/api/video/tasks'),
    enabled: !!session?.user,
  });

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-20">
        <h1 className="font-serif text-5xl tracking-tight">My videos</h1>
        {!videos.data?.items?.length && !videos.isLoading ? (
          <p className="text-muted-foreground mt-6">
            No videos yet.{' '}
            <a href="/#create" className="underline">
              Create your first video
            </a>
          </p>
        ) : null}
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {videos.data?.items.map((task) => {
            const url = videoFromTask(task);
            return (
              <article
                key={task.id}
                className="overflow-hidden rounded-2xl border"
              >
                {url ? (
                  <video
                    src={url}
                    controls
                    playsInline
                    preload="metadata"
                    className="aspect-video w-full bg-black object-cover"
                  />
                ) : (
                  <div className="flex aspect-video w-full items-center justify-center bg-black text-sm text-white capitalize">
                    {task.status}
                  </div>
                )}
                <div className="p-5">
                  <p className="font-medium capitalize">{task.status}</p>
                  {templateName(task) ? (
                    <p className="text-muted-foreground mt-1 text-sm">
                      {templateName(task)}
                    </p>
                  ) : null}
                  <p className="text-muted-foreground mt-1 text-sm">
                    {new Date(task.createdAt).toLocaleDateString()}
                  </p>
                  {url ? (
                    <a
                      href={url}
                      download
                      className="mt-4 inline-block text-sm underline"
                    >
                      Download
                    </a>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute('/my-videos')({
  head: () => ({
    meta: [
      { title: `My videos | ${videoSite.brandName}` },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: MyVideosPage,
});
