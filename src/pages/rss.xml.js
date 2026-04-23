import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import { SITE } from "@consts";
import MarkdownIt from "markdown-it";
import sanitizeHtml from "sanitize-html";

const parser = new MarkdownIt({ html: true, linkify: true });

function stripMdxImports(markdown) {
  return markdown
    .split("\n")
    .filter((line) => !/^\s*(import|export)\s+.+/.test(line))
    .join("\n");
}

function absolutizeLinks(html, site, postPath) {
  const siteURL = new URL(site);
  const postURL = new URL(postPath, siteURL);

  return html.replace(
    /(href|src)=["']([^"']+)["']/g,
    (full, attr, path) => {
      if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(path) || path.startsWith("#")) {
        return full;
      }
      const base = path.startsWith("/") ? siteURL : postURL;
      return `${attr}="${new URL(path, base).toString()}"`;
    },
  );
}

export async function GET(context) {
  const posts = (await getCollection("blog"))
    .filter((post) => !post.data.draft && post.data.status !== "draft")
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  return rss({
    title: SITE.TITLE,
    description: SITE.DESCRIPTION,
    site: context.site,
    items: posts.map((post) => {
      const postPath = `/blog/${post.slug}/`;
      const html = parser.render(stripMdxImports(post.body));
      const content = sanitizeHtml(absolutizeLinks(html, context.site, postPath), {
        allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img"]),
        allowedAttributes: {
          ...sanitizeHtml.defaults.allowedAttributes,
          img: ["src", "alt", "title", "width", "height"],
          a: ["href", "name", "target", "rel"],
        },
      });

      return {
        title: post.data.title,
        description: post.data.description,
        pubDate: post.data.date,
        link: postPath,
        content,
      };
    }),
    customData: `<language>en-us</language>`,
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
    },
    trailingSlash: false,
  });
}
