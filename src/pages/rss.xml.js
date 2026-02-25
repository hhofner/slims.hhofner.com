import rss from "@astrojs/rss";
import { SITE } from "@consts";
import { getCollection } from "astro:content";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";

function stripMdxImports(markdown) {
  return markdown
    .split("\n")
    .filter((line) => !/^\s*(import|export)\s+.+/.test(line))
    .join("\n");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function renderPostBodyToHtml(markdown) {
  const normalized = stripMdxImports(markdown);

  try {
    const output = await unified()
      .use(remarkParse)
      .use(remarkRehype)
      .use(rehypeStringify)
      .process(normalized);

    return String(output);
  } catch {
    return `<pre>${escapeHtml(normalized)}</pre>`;
  }
}

function absolutizeLinks(html, site, postPath) {
  const siteURL = new URL(site);
  const postURL = new URL(postPath, siteURL);

  return html
    .replace(/(href|src)=["'](\/[^"']*)["']/g, (_full, attr, path) => {
      const absolute = new URL(path, siteURL).toString();
      return `${attr}="${absolute}"`;
    })
    .replace(/(href|src)=["'](\.{1,2}\/[^"']*)["']/g, (_full, attr, path) => {
      const absolute = new URL(path, postURL).toString();
      return `${attr}="${absolute}"`;
    })
    .replace(/(href|src)=["']([^"']+)["']/g, (full, attr, path) => {
      const isAbsolute =
        /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(path) ||
        path.startsWith("/") ||
        path.startsWith("#") ||
        path.startsWith("?");
      if (isAbsolute) {
        return full;
      }

      const absolute = new URL(path, postURL).toString();
      return `${attr}="${absolute}"`;
    });
}

export async function GET(context) {
  const blog = (await getCollection("blog"))
    .filter((post) => !post.data.draft && post.data.status !== "draft")
    .sort(
      (a, b) => new Date(b.data.date).valueOf() - new Date(a.data.date).valueOf(),
    );

  const items = await Promise.all(
    blog.map(async (post) => {
      const postPath = `/blog/${post.slug}/`;
      const html = await renderPostBodyToHtml(post.body);
      const content = absolutizeLinks(html, context.site, postPath);

      return {
        title: post.data.title,
        description: post.data.description,
        pubDate: post.data.date,
        link: postPath,
        content,
      };
    }),
  );

  items.sort(
    (a, b) => new Date(b.pubDate).valueOf() - new Date(a.pubDate).valueOf(),
  );

  return rss({
    title: SITE.TITLE,
    description: SITE.DESCRIPTION,
    site: context.site,
    items,
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
    },
    customData: `<language>en-us</language><atom:link href="${new URL("/rss.xml", context.site)}" rel="self" type="application/rss+xml" />`,
  });
}
