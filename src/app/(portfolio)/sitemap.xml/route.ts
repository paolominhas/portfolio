// app/sitemap.xml/route.ts
import { visibleProjects } from '@/data/projects';
import { sitemapEntries } from '@/lib/blog/posts';
import { LAST_UPDATED, LEGAL_PAGES } from '@/data/legal';

// Rendered once at build and then refreshed hourly, so a blog post dated today
// reaches the sitemap without a rebuild.
export const dynamic = 'force-static';
export const revalidate = 3600;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function GET() {
  const baseUrl = 'https://paolo.org.uk';

  // 1. Setup the XML with Google's specific Image and Video namespaces
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
`;

  // 2. Add your static pages (Home, About, etc.)
  xml += `  <url>
    <loc>${baseUrl}</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
`;

  // 3. Loop through your projects and attach their media
  // External projects live on their own subdomain and /projects/<slug> only redirects,
  // so they don't belong in this sitemap.
  visibleProjects().filter((p) => !p.external).forEach((project) => {
    xml += `  <url>
    <loc>${baseUrl}/projects/${project.slug}</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
`;

    // 4. Inject Image Tags (if the project has a cover image)
    if (project.image) {
      // Note: Google requires absolute URLs for images
      const imageUrl = project.image.startsWith('http')
        ? project.image
        : `${baseUrl}${project.image}`;

      xml += `    <image:image>
      <image:loc>${imageUrl}</image:loc>
      <image:title>${esc(project.title)}</image:title>
    </image:image>
`;
    }

    xml += `  </url>\n`;
  });

  // 5. The blog: the index, every published post with the photos on it, and each topic page.
  // Only <image:loc> is emitted here: Google dropped image:title and image:caption from the
  // image sitemap format in 2022, so they would be ignored.
  for (const e of sitemapEntries()) {
    xml += `  <url>
    <loc>${esc(e.loc)}</loc>
    <lastmod>${e.lastmod}</lastmod>
`;
    for (const img of e.images) {
      xml += `    <image:image>
      <image:loc>${esc(img)}</image:loc>
    </image:image>
`;
    }
    xml += `  </url>\n`;
  }

  // 6. Privacy, terms and the Partitura page.
  for (const { path } of Object.values(LEGAL_PAGES)) {
    xml += `  <url>
    <loc>${baseUrl}${path}</loc>
    <lastmod>${LAST_UPDATED}</lastmod>
  </url>
`;
  }

  xml += `</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml',
      // Cache control ensures browsers and bots cache the file properly
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate',
    },
  });
}
