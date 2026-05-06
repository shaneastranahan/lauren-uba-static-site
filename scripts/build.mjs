import { mkdir, readFile, readdir, rm, writeFile, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const src = path.join(root, "src");
const dist = path.join(root, "dist");

function countIndent(line) {
  return line.match(/^ */)?.[0].length || 0;
}

function parseScalar(raw) {
  const value = raw.trim();
  if (value === "") return "";
  if (value === "null") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

function parseYaml(text) {
  const lines = text.replace(/\r/g, "").split("\n");

  function parseBlock(index, indent) {
    while (index < lines.length && lines[index].trim() === "") index++;
    if (index >= lines.length) return [{}, index];
    const isArray = lines[index].slice(indent).startsWith("- ");
    return isArray ? parseArray(index, indent) : parseObject(index, indent);
  }

  function collectBlockScalar(index, parentIndent) {
    const block = [];
    let baseIndent = null;
    while (index < lines.length) {
      const line = lines[index];
      if (line.trim() === "") {
        block.push("");
        index++;
        continue;
      }
      const indent = countIndent(line);
      if (indent <= parentIndent) break;
      if (baseIndent === null) baseIndent = indent;
      block.push(line.slice(Math.min(baseIndent, line.length)));
      index++;
    }
    return [block.join("\n").trimEnd(), index];
  }

  function assignValue(obj, key, rest, index, indent) {
    if (rest === "|") {
      const [value, next] = collectBlockScalar(index, indent);
      obj[key] = value;
      return next;
    }
    if (rest === "") {
      const [value, next] = parseBlock(index, indent + 2);
      obj[key] = value;
      return next;
    }
    obj[key] = parseScalar(rest);
    return index;
  }

  function parseObject(index, indent) {
    const obj = {};
    while (index < lines.length) {
      const line = lines[index];
      if (line.trim() === "") {
        index++;
        continue;
      }
      const currentIndent = countIndent(line);
      if (currentIndent < indent) break;
      if (currentIndent > indent) break;
      const trimmed = line.trim();
      if (trimmed.startsWith("- ")) break;
      const match = trimmed.match(/^([^:]+):(.*)$/);
      if (!match) {
        index++;
        continue;
      }
      const key = match[1].trim();
      const rest = match[2].trim();
      index++;
      index = assignValue(obj, key, rest, index, currentIndent);
    }
    return [obj, index];
  }

  function parseArray(index, indent) {
    const arr = [];
    while (index < lines.length) {
      const line = lines[index];
      if (line.trim() === "") {
        index++;
        continue;
      }
      const currentIndent = countIndent(line);
      if (currentIndent < indent) break;
      if (currentIndent > indent) break;
      const trimmed = line.trim();
      if (!trimmed.startsWith("- ")) break;
      const rest = trimmed.slice(2).trim();
      index++;
      if (rest === "") {
        const [value, next] = parseBlock(index, indent + 2);
        arr.push(value);
        index = next;
        continue;
      }
      const pair = rest.match(/^([^:]+):(.*)$/);
      if (pair) {
        const item = {};
        index = assignValue(item, pair[1].trim(), pair[2].trim(), index, currentIndent);
        while (index < lines.length) {
          const childLine = lines[index];
          if (childLine.trim() === "") {
            index++;
            continue;
          }
          const childIndent = countIndent(childLine);
          if (childIndent <= currentIndent) break;
          if (childIndent !== indent + 2) break;
          const child = childLine.trim().match(/^([^:]+):(.*)$/);
          if (!child) break;
          index++;
          index = assignValue(item, child[1].trim(), child[2].trim(), index, childIndent);
        }
        arr.push(item);
      } else {
        arr.push(parseScalar(rest));
      }
    }
    return [arr, index];
  }

  return parseBlock(0, 0)[0];
}

function splitFrontmatter(markdown) {
  if (!markdown.startsWith("---")) return [{}, markdown];
  const end = markdown.indexOf("\n---", 3);
  if (end === -1) return [{}, markdown];
  const yaml = markdown.slice(3, end).trim();
  const body = markdown.slice(end + 4).trim();
  return [parseYaml(yaml), body];
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(value = "") {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

function pageUrl(page) {
  return page.slug === "home" ? "/" : `/${page.slug}/`;
}

function outputPath(page) {
  return page.slug === "home"
    ? path.join(dist, "index.html")
    : path.join(dist, page.slug, "index.html");
}

function relUrl(fromUrl, target) {
  if (!target || /^(https?:|mailto:|tel:|#)/.test(target)) return target;
  const fromDir = fromUrl.endsWith("/") ? fromUrl : path.posix.dirname(fromUrl);
  let relative = path.posix.relative(fromDir, target);
  if (!relative) relative = ".";
  if (!relative.startsWith(".") && !relative.startsWith("/")) relative = `./${relative}`;
  if (target.endsWith("/") && relative !== "." && !relative.endsWith("/")) relative += "/";
  return relative.replace(/\/index\.html$/, "/");
}

function sectionAttrs(section, className) {
  const id = section.id ? ` id="${escapeAttr(section.id)}"` : "";
  return `class="${className}"${id}`;
}

function renderParagraphs(items = []) {
  return items.map((item) => {
    const text = typeof item === "string" ? item : item.text;
    const strongPrefix = typeof item === "object" ? item.strong_prefix : null;
    if (strongPrefix && text.startsWith(strongPrefix)) {
      return `<p><strong>${escapeHtml(strongPrefix)}</strong>${escapeHtml(text.slice(strongPrefix.length))}</p>`;
    }
    return `<p>${escapeHtml(text)}</p>`;
  }).join("\n");
}

function renderContactButton(section, currentUrl) {
  const cta = section.cta || { label: "Contact", url: "mailto:lauren.a.uba@gmail.com" };
  return `
    ${section.heading ? `<h2>${escapeHtml(section.heading)}</h2>` : ""}
    <p class="center"><a class="button" href="${relUrl(currentUrl, cta.url)}">${escapeHtml(cta.label)}</a></p>`;
}

function renderSection(section, currentUrl) {
  switch (section.type) {
    case "hero_split":
      return `<section ${sectionAttrs(section, "hero-split")}>
        <div class="hero-copy">
          <h1>${(section.heading_lines || [section.heading]).filter(Boolean).map((line) => `<span>${escapeHtml(line)}</span>`).join("")}</h1>
          <div class="copy-block">${renderParagraphs(section.paragraphs)}</div>
        </div>
        <img src="${relUrl(currentUrl, section.image.src)}" alt="${escapeAttr(section.image.alt)}" class="hero-image">
      </section>`;
    case "contact_band":
      return `<section ${sectionAttrs(section, "contact-band contact-button-band")}>${renderContactButton(section, currentUrl)}</section>`;
    case "image_intro":
      return `<section ${sectionAttrs(section, "image-intro")}>
        <img src="${relUrl(currentUrl, section.image.src)}" alt="${escapeAttr(section.image.alt)}">
        <div class="narrow-copy">
          <h1>${escapeHtml(section.heading)}</h1>
          ${renderParagraphs(section.paragraphs)}
          ${section.cta ? `<p class="center"><a class="button" href="${relUrl(currentUrl, section.cta.url)}">${escapeHtml(section.cta.label)}</a></p>` : ""}
        </div>
      </section>`;
    case "offerings_hero":
      return `<section ${sectionAttrs(section, "offerings-hero")}><div>
        <h1>${escapeHtml(section.heading)} <em>${escapeHtml(section.emphasis || "")}</em>${section.trailing ? ` ${escapeHtml(section.trailing)}` : ""}</h1>
        ${renderParagraphs(section.paragraphs)}
      </div></section>`;
    case "cards":
      return `<section ${sectionAttrs(section, "cards-section")}><div class="cards-grid">
        ${(section.items || []).map((item) => `<article class="service-card">
          <img src="${relUrl(currentUrl, item.image.src)}" alt="${escapeAttr(item.image.alt)}">
          <div>
            <h2>${escapeHtml(item.title)}</h2>
            <p>${escapeHtml(item.text)}</p>
          </div>
        </article>`).join("\n")}
      </div></section>`;
    case "image_text_overlap":
      return `<section ${sectionAttrs(section, "image-text-overlap")}>
        <img src="${relUrl(currentUrl, section.image.src)}" alt="${escapeAttr(section.image.alt)}">
        <div>
          <h2>${escapeHtml(section.heading)}</h2>
          ${renderParagraphs(section.paragraphs)}
        </div>
      </section>`;
    case "skills":
      return `<section ${sectionAttrs(section, "skills-panel")}>
        <h2>${escapeHtml(section.heading)}</h2>
        <ul>${(section.items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
      </section>`;
    case "quote":
      return `<section ${sectionAttrs(section, "quote-band")}>
        <blockquote>${escapeHtml(section.quote)}</blockquote>
        <cite>${escapeHtml(section.cite)}</cite>
      </section>`;
    case "testimonials":
      return `<section ${sectionAttrs(section, "testimonial-carousel")} data-testimonials>
        <button class="testimonial-arrow testimonial-arrow--prev" type="button" data-testimonial-prev aria-label="Previous testimonial">‹</button>
        ${(section.items || []).map((item, index) => `<figure class="testimonial-slide"${index === 0 ? "" : " hidden"} data-testimonial-slide="${index}">
          <blockquote>${escapeHtml(item.quote)}</blockquote>
          <figcaption>${escapeHtml(item.cite)}</figcaption>
        </figure>`).join("\n")}
        <button class="testimonial-arrow testimonial-arrow--next" type="button" data-testimonial-next aria-label="Next testimonial">›</button>
        <div class="testimonial-dots" aria-label="Testimonials">
          ${(section.items || []).map((item, index) => `<button type="button" data-testimonial-dot="${index}"${index === 0 ? " aria-current=\"true\"" : ""} aria-label="${escapeAttr(item.cite.split(",")[0] || `Testimonial ${index + 1}`)}"></button>`).join("\n")}
        </div>
      </section>`;
    case "contact_split":
      return `<section ${sectionAttrs(section, "contact-split")}>
        <div class="contact-prompt">${escapeHtml(section.prompt)}</div>
        <div class="contact-split-button">${renderContactButton(section, currentUrl)}</div>
      </section>`;
    case "project_gallery":
      return `<section ${sectionAttrs(section, "project-gallery")} data-project-gallery>
        ${(section.items || []).map((item, index) => `<button class="project-thumb" type="button" data-gallery-index="${index}" data-title="${escapeAttr(item.title)}" data-description="${escapeAttr(item.description || "")}" data-link="${escapeAttr(item.link || "")}" data-image="${relUrl(currentUrl, item.image.src)}">
          <img src="${relUrl(currentUrl, item.image.src)}" alt="${escapeAttr(item.image.alt)}">
          <span>${escapeHtml(item.title)}</span>
        </button>`).join("\n")}
      </section>
      <div class="project-lightbox" data-project-lightbox hidden>
        <div class="project-lightbox__panel" role="dialog" aria-modal="true" aria-labelledby="project-lightbox-title">
          <button class="project-lightbox__close" type="button" data-lightbox-close aria-label="Close project details">×</button>
          <button class="project-lightbox__nav project-lightbox__nav--prev" type="button" data-lightbox-prev aria-label="Previous project">‹</button>
          <div class="project-lightbox__media"><img src="" alt="" data-lightbox-image></div>
          <article class="project-lightbox__copy">
            <p class="project-lightbox__count" data-lightbox-count></p>
            <h2 id="project-lightbox-title" data-lightbox-title></h2>
            <div data-lightbox-description></div>
            <p><a class="project-lightbox__link" href="#" target="_blank" rel="noreferrer noopener" data-lightbox-link>Visit project</a></p>
          </article>
          <button class="project-lightbox__nav project-lightbox__nav--next" type="button" data-lightbox-next aria-label="Next project">›</button>
        </div>
      </div>`;
    case "image_gallery":
      return `<section ${sectionAttrs(section, "image-gallery")}>
        ${(section.images || []).map((image) => `<figure><img src="${relUrl(currentUrl, image.src)}" alt="${escapeAttr(image.alt)}"></figure>`).join("\n")}
      </section>`;
    default:
      return "";
  }
}

function renderLayout({ site, page, pages }) {
  const currentUrl = pageUrl(page);
  const title = page.browser_title || (page.slug === "home" ? site.site.name : `${page.title} | ${site.site.name}`);
  const nav = site.navigation.map((item) => `<a href="${relUrl(currentUrl, item.url)}"${item.url === currentUrl ? " aria-current=\"page\"" : ""}>${escapeHtml(item.label)}</a>`).join("\n");
  const footerLinks = (Array.isArray(site.footer.links) ? site.footer.links : []).map((item) => `<a href="${relUrl(currentUrl, item.url)}">${escapeHtml(item.label)}</a>`).join("\n");
  const bodyClass = `page-${page.slug}`;
  const linkedinIcon = `<img src="${relUrl(currentUrl, "/assets/images/linkedin.png")}" alt="" aria-hidden="true">`;
  const sections = (page.sections || []).map((section) => renderSection(section, currentUrl)).join("\n");
  return `<!doctype html>
<html lang="${escapeAttr(site.site.language || "en")}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(page.description || site.site.description)}">
  <link rel="icon" href="${relUrl(currentUrl, "/favicon.ico")}?v=20260506" sizes="any">
  <link rel="icon" sizes="32x32" href="${relUrl(currentUrl, "/favicon-32.png")}?v=20260506" type="image/png">
  <link rel="icon" sizes="192x192" href="${relUrl(currentUrl, "/favicon-192.png")}?v=20260506" type="image/png">
  <link rel="shortcut icon" href="${relUrl(currentUrl, "/favicon-32.png")}?v=20260506" type="image/png">
  <link rel="apple-touch-icon" href="${relUrl(currentUrl, "/apple-touch-icon.png")}?v=20260506" type="image/png">
  <link rel="stylesheet" href="${relUrl(currentUrl, "/assets/styles.css")}">
  <script src="${relUrl(currentUrl, "/assets/scripts/site.js")}" defer></script>
</head>
<body class="${bodyClass}">
  <header class="site-header">
    <a class="logo" href="${relUrl(currentUrl, "/")}" aria-label="${escapeAttr(site.site.name)} home">
      <img src="${relUrl(currentUrl, "/assets/images/logo.png")}" alt="${escapeAttr(site.site.name)}">
    </a>
    <nav aria-label="Primary navigation">${nav}</nav>
    <a class="social-link" href="${relUrl(currentUrl, site.social?.linkedin || "#")}" aria-label="LinkedIn">${linkedinIcon}</a>
  </header>
  <main>
    ${sections}
  </main>
  <footer class="site-footer">
    <p>${escapeHtml(site.footer.email)}</p>
    <p class="footer-social"><a href="${relUrl(currentUrl, site.social?.linkedin || "#")}" aria-label="LinkedIn">${linkedinIcon}</a></p>
    <p>${escapeHtml(site.footer.copyright)}</p>
    ${footerLinks ? `<nav aria-label="Footer links">${footerLinks}</nav>` : ""}
  </footer>
</body>
</html>`;
}

async function loadPages() {
  const pagesDir = path.join(src, "content", "pages");
  const files = (await readdir(pagesDir)).filter((file) => file.endsWith(".md"));
  const pages = [];
  for (const file of files) {
    const raw = await readFile(path.join(pagesDir, file), "utf8");
    const [data, body] = splitFrontmatter(raw);
    pages.push({ ...data, body, file });
  }
  return pages.sort((a, b) => (a.order || 99) - (b.order || 99));
}

async function build() {
  const site = parseYaml(await readFile(path.join(src, "content", "site.yml"), "utf8"));
  const pages = await loadPages();
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  await mkdir(path.join(dist, "assets"), { recursive: true });
  await cp(path.join(src, "assets"), path.join(dist, "assets"), { recursive: true });
  if (existsSync(path.join(root, "public"))) {
    await cp(path.join(root, "public"), dist, { recursive: true });
  }
  await cp(path.join(src, "styles", "styles.css"), path.join(dist, "assets", "styles.css"));
  await writeFile(path.join(dist, ".nojekyll"), "");
  for (const page of pages) {
    const out = outputPath(page);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, renderLayout({ site, page, pages }));
  }
  const sitemap = pages.map((page) => pageUrl(page)).join("\n");
  await writeFile(path.join(dist, "routes.txt"), `${sitemap}\n`);
  console.log(`Built ${pages.length} pages into ${dist}`);
}

await build();
