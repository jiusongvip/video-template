import { createFileRoute } from '@tanstack/react-router';

import { envConfigs } from '@/config';
import { baseLocale } from '@/paraglide/runtime.js';
import { getLocalPosts, mergePosts } from '@/content/posts';
import { videoSite } from '@/content/video/config';
import { videoTemplates } from '@/content/video/templates';

const STATIC_PAGES: { path: string; title: string; description: string }[] = [
  { path: '', title: 'Home', description: 'AI video generator landing page' },
  {
    path: '/templates',
    title: 'Video templates',
    description: 'Reusable 16:9 video templates with prompts and use cases',
  },
  {
    path: '/pricing',
    title: 'Pricing',
    description: 'Per-video pricing for AI video generation',
  },
];

export const Route = createFileRoute('/llms-full.txt')({
  server: {
    handlers: {
      GET: async () => {
        const { app_url } = envConfigs;

        const lines: string[] = [
          `# ${videoSite.brandName}`,
          '',
          `> ${videoSite.seo.homeDescription}`,
          '',
          '## Pages',
          '',
          ...STATIC_PAGES.map(
            (p) => `- [${p.title}](${app_url}${p.path}): ${p.description}`
          ),
          '',
          '## Video Templates',
          '',
        ];

        for (const t of videoTemplates) {
          lines.push(`### ${t.name}`, '');
          lines.push(`URL: ${app_url}/templates/${t.slug}`);
          lines.push(`Description: ${t.description}`);
          if (t.longDescription) lines.push('', t.longDescription);
          lines.push('', `Prompt: ${t.prompt}`);
          lines.push(`Use cases: ${t.useCases.join(', ')}`);
          lines.push(
            `Aspect ratio: ${t.aspectRatio}; duration: ${t.durationSeconds}s; price: $${videoSite.priceUsd} per video`
          );
          lines.push('', '---', '');
        }

        // Blog is off by default — see videoSite.blogEnabled.
        if (videoSite.blogEnabled) {
          let posts = getLocalPosts(baseLocale);
          try {
            const { listPublishedArticles, findPublishedBySlug } =
              await import('@/modules/posts/service');
            const rows = await listPublishedArticles().catch(() => []);
            const dbPosts = rows.map((row) => ({
              slug: row.slug,
              title: row.title || row.slug,
              description: row.description || '',
              createdAt: new Date(row.createdAt).toISOString(),
              source: 'db' as const,
            }));
            posts = mergePosts(dbPosts, posts);

            if (posts.length > 0) {
              lines.push('', '## Blog Posts', '');

              for (const post of posts) {
                lines.push(`### ${post.title}`, '');
                lines.push(`URL: ${app_url}/blog/${post.slug}`);
                if (post.description)
                  lines.push(`Description: ${post.description}`);
                lines.push('');

                if (post.source === 'db') {
                  const detail = await findPublishedBySlug(post.slug).catch(
                    () => null
                  );
                  if (detail?.content) {
                    lines.push(detail.content, '');
                  }
                }

                lines.push('---', '');
              }
            }
          } catch {
            // Database unreachable — list local posts without content.
            if (posts.length > 0) {
              lines.push('', '## Blog Posts', '');
              for (const post of posts) {
                lines.push(`### ${post.title}`, '');
                lines.push(`URL: ${app_url}/blog/${post.slug}`);
                if (post.description)
                  lines.push(`Description: ${post.description}`);
                lines.push('', '---', '');
              }
            }
          }
        }

        lines.push('');

        return new Response(lines.join('\n'), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      },
    },
  },
});
