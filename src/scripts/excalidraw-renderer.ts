interface ExcalidrawElement {
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor?: string;
  backgroundColor?: string;
  strokeWidth?: number;
  points?: [number, number][];
  text?: string;
  fontSize?: number;
  endArrowhead?: string | null;
  isDeleted?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function excalidrawJsonToSvg(data: {
  elements?: ExcalidrawElement[];
  appState?: { viewBackgroundColor?: string };
}): string {
  const elements = (data.elements ?? []).filter((el) => !el.isDeleted);
  if (elements.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160" style="width:100%;height:auto;background:#faf9f5"><text x="300" y="84" text-anchor="middle" font-size="13" fill="#6e6d68" font-family="monospace">EMPTY CANVAS</text></svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    if (el.points && el.points.length > 0) {
      for (const [px, py] of el.points) {
        minX = Math.min(minX, el.x + px);
        minY = Math.min(minY, el.y + py);
        maxX = Math.max(maxX, el.x + px);
        maxY = Math.max(maxY, el.y + py);
      }
    } else {
      const x1 = Math.min(el.x, el.x + el.width);
      const y1 = Math.min(el.y, el.y + el.height);
      const x2 = Math.max(el.x, el.x + el.width);
      const y2 = Math.max(el.y, el.y + el.height);
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
    }
  }

  const pad = 24;
  const vbX = Math.floor(minX - pad);
  const vbY = Math.floor(minY - pad);
  const vbW = Math.max(160, Math.ceil(maxX - minX + pad * 2));
  const vbH = Math.max(100, Math.ceil(maxY - minY + pad * 2));
  const bg = data.appState?.viewBackgroundColor || "#faf9f5";

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" style="width:100%;height:auto;display:block;background:${escapeXml(bg)}">`,
    `<defs><marker id="exc-arrow" markerWidth="10" markerHeight="7" refX="8" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#121211"/></marker></defs>`,
  ];

  for (const el of elements) {
    const stroke = el.strokeColor || "#121211";
    const fill =
      el.backgroundColor && el.backgroundColor !== "transparent"
        ? el.backgroundColor
        : "none";
    const sw = el.strokeWidth ?? 2;

    if (el.type === "rectangle") {
      parts.push(
        `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${sw}"/>`
      );
    } else if (el.type === "ellipse") {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      parts.push(
        `<ellipse cx="${cx}" cy="${cy}" rx="${Math.abs(el.width / 2)}" ry="${Math.abs(el.height / 2)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${sw}"/>`
      );
    } else if (el.type === "diamond") {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const pts = `${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}`;
      parts.push(
        `<polygon points="${pts}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${sw}"/>`
      );
    } else if (
      (el.type === "line" || el.type === "arrow" || el.type === "freedraw") &&
      el.points &&
      el.points.length > 0
    ) {
      const d = el.points
        .map(([px, py], idx) => `${idx === 0 ? "M" : "L"}${el.x + px} ${el.y + py}`)
        .join(" ");
      const marker =
        el.type === "arrow" && el.endArrowhead !== null
          ? ' marker-end="url(#exc-arrow)"'
          : "";
      parts.push(
        `<path d="${d}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${marker}/>`
      );
    } else if (el.type === "text" && el.text) {
      const fs = el.fontSize ?? 16;
      const lines = el.text.split("\n");
      lines.forEach((line, idx) => {
        parts.push(
          `<text x="${el.x}" y="${el.y + fs + idx * fs * 1.25}" font-size="${fs}" fill="${escapeXml(stroke)}" font-family="-apple-system, BlinkMacSystemFont, sans-serif">${escapeXml(line)}</text>`
        );
      });
    }
  }

  parts.push("</svg>");
  return parts.join("");
}

function openLightbox(innerHtml: string, captionText: string) {
  const modal = document.getElementById("media-lightbox");
  const content = document.getElementById("media-lightbox-content");
  const caption = document.getElementById("media-lightbox-caption");
  if (!modal || !content || !caption) return;
  content.innerHTML = innerHtml;
  caption.textContent = captionText;
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

export async function hydrateMediaAndExcalidraw(root: ParentNode = document) {
  const cards = root.querySelectorAll<HTMLElement>(".excalidraw-card");
  for (const card of cards) {
    const src = card.dataset.excalidrawSrc;
    const alt = card.dataset.excalidrawAlt || "Excalidraw diagram";
    const mount = card.querySelector<HTMLElement>(".excalidraw-mount");
    if (!src || !mount) continue;

    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error("Failed to fetch drawing");
      const json = await res.json();
      const svg = excalidrawJsonToSvg(json);
      mount.innerHTML = svg;

      card.querySelector<HTMLButtonElement>(".excalidraw-zoom-btn")?.addEventListener("click", () => {
        openLightbox(
          `<div style="min-width:min(88vw,1100px);max-height:82vh;overflow:auto">${svg}</div>`,
          alt
        );
      });
    } catch {
      mount.textContent = `Could not load ${src}`;
    }
  }

  const imgBtns = root.querySelectorAll<HTMLButtonElement>(".zoomable-img-btn");
  for (const btn of imgBtns) {
    btn.addEventListener("click", () => {
      const src = btn.dataset.imgSrc || "";
      const alt = btn.dataset.imgAlt || "";
      if (!src) return;
      openLightbox(
        `<img src="${escapeXml(src)}" alt="${escapeXml(alt)}" class="block max-h-[85vh] max-w-[92vw] w-auto object-contain" />`,
        alt
      );
    });
  }
}
