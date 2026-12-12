import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Spinner } from "./ui";

// Draws every page of a PDF onto canvases with pdf.js. Works on phones, where <iframe> PDFs show blank or black.
// pdf.js is loaded on demand so it does not weigh down the main bundle.
async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

function Page({ doc, n, width }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!doc || !width) return undefined;
    let dead = false;
    let task;
    (async () => {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: (width / base.width) * dpr });
      const canvas = ref.current;
      if (!canvas || dead) return;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
      task = page.render({
        canvasContext: canvas.getContext("2d"),
        canvas,
        viewport,
      });
      try {
        await task.promise;
      } catch {
        /* cancelled by a re-render */
      }
    })();
    return () => {
      dead = true;
      task?.cancel();
    };
  }, [doc, n, width]);
  return (
    <canvas
      ref={ref}
      className="block max-w-none rounded border border-line bg-white shadow-sm"
    />
  );
}

export default function PdfViewer({ blob }) {
  const box = useRef(null);
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  const [boxWidth, setBoxWidth] = useState(0);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let dead = false;
    let loaded;
    (async () => {
      try {
        const pdfjs = await loadPdfjs();
        loaded = await pdfjs.getDocument({
          data: new Uint8Array(await blob.arrayBuffer()),
        }).promise;
        if (!dead) setDoc(loaded);
      } catch {
        if (!dead)
          setError(
            "This PDF could not be displayed. Try downloading it instead.",
          );
      }
    })();
    return () => {
      dead = true;
      loaded?.destroy?.();
    };
  }, [blob]);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setBoxWidth(Math.max(240, el.clientWidth - 16));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc]);

  if (error)
    return <p className="py-16 text-center text-sm text-rose-600">{error}</p>;
  if (!doc)
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
        <Spinner className="h-5 w-5 text-brand" />
        Preparing preview…
      </div>
    );

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-muted">
        <span>
          {doc.numPages} page{doc.numPages > 1 ? "s" : ""}
        </span>
        <div className="flex items-center gap-1">
          <button
            className="btn-ghost px-2 py-1"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))}
            disabled={zoom <= 0.6}
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-10 text-center font-semibold">
            {Math.round(zoom * 100)}%
          </span>
          <button
            className="btn-ghost px-2 py-1"
            onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.2).toFixed(1)))}
            disabled={zoom >= 2.4}
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div
        ref={box}
        className="max-h-[62dvh] overflow-auto rounded-lg bg-line/40 p-2"
      >
        <div className="flex w-max min-w-full flex-col items-center gap-3">
          {Array.from({ length: doc.numPages }, (_, i) => (
            <Page key={i} doc={doc} n={i + 1} width={boxWidth * zoom} />
          ))}
        </div>
      </div>
    </div>
  );
}
