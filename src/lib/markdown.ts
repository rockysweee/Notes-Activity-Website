import { Marked, Renderer } from "marked";
import hljs from "highlight.js";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const renderer = new Renderer();

renderer.code = ({ text, lang }) => {
  const language = lang && hljs.getLanguage(lang) ? lang : undefined;
  const highlighted = language
    ? hljs.highlight(text, { language }).value
    : hljs.highlightAuto(text).value;
  return `<pre><code class="hljs ${language ? `language-${language}` : ""}">${highlighted}</code></pre>`;
};

renderer.image = ({ href, text }) => {
  const src = href || "";
  const alt = text || "Diagram / Handwritten note";

  if (src.split("?")[0].toLowerCase().endsWith(".excalidraw")) {
    return `
      <figure class="excalidraw-card my-6 border border-[#d6d4cc] bg-[#faf9f5]" data-excalidraw-src="${escapeHtml(src)}" data-excalidraw-alt="${escapeHtml(alt)}">
        <div class="flex items-center justify-between border-b border-[#d6d4cc] bg-[#eceae3] px-3 py-1.5 font-mono text-[11px] text-[#6e6d68]">
          <span>Excalidraw: ${escapeHtml(alt)}</span>
          <button type="button" class="excalidraw-zoom-btn border border-[#121211] bg-[#faf9f5] px-2 py-0.5 text-[10px] font-medium text-[#121211] hover:bg-[#121211] hover:text-[#faf9f5]">
            Fullscreen [↗]
          </button>
        </div>
        <div class="excalidraw-mount flex min-h-[160px] w-full items-center justify-center p-2 font-mono text-xs text-[#6e6d68]">
          RENDERING DIAGRAM...
        </div>
      </figure>
    `;
  }

  return `
    <figure class="my-6 border border-[#d6d4cc] bg-[#faf9f5]">
      <div class="flex items-center justify-between border-b border-[#d6d4cc] bg-[#eceae3] px-3 py-1.5 font-mono text-[11px] text-[#6e6d68]">
        <span class="truncate">${escapeHtml(alt)}</span>
        <button type="button" class="zoomable-img-btn shrink-0 border border-[#121211] bg-[#faf9f5] px-2 py-0.5 text-[10px] font-medium text-[#121211] hover:bg-[#121211] hover:text-[#faf9f5]" data-img-src="${escapeHtml(src)}" data-img-alt="${escapeHtml(alt)}">
          Expand [↗]
        </button>
      </div>
      <button type="button" class="zoomable-img-btn block w-full cursor-zoom-in bg-[#faf9f5] p-2 text-left" data-img-src="${escapeHtml(src)}" data-img-alt="${escapeHtml(alt)}">
        <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="block h-auto w-full object-contain" loading="lazy" />
      </button>
    </figure>
  `;
};

renderer.link = ({ href, text }) => {
  const url = href || "#";
  const isExternal = url.startsWith("http");
  return `<a href="${escapeHtml(url)}"${isExternal ? ' target="_blank" rel="noopener noreferrer"' : ""}>${text}</a>`;
};

const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer,
});

export function renderMarkdown(markdown: string): string {
  return marked.parse(markdown || "") as string;
}
