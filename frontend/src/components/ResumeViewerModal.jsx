import { lazy, Suspense, useEffect, useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { Button, Modal, Spinner } from "./ui";
import { fetchFileBlob, fileUrl, isInternalFile } from "../utils/files";

const PdfViewer = lazy(() => import("./PdfViewer"));

// Previews a resume inside the app. The PDF is fetched with your session cookie, then drawn by pdf.js.
export default function ResumeViewerModal({ url, name, open, onClose }) {
  const [state, setState] = useState({ status: "idle", blob: null, error: "" });

  useEffect(() => {
    if (!open || !url) return undefined;
    let dead = false;
    setState({ status: "loading", blob: null, error: "" });
    fetchFileBlob(url)
      .then((blob) => !dead && setState({ status: "ready", blob, error: "" }))
      .catch(
        (e) =>
          !dead &&
          setState({
            status: "error",
            blob: null,
            error: e.message || "Could not load the file.",
          }),
      );
    return () => {
      dead = true;
    };
  }, [open, url]);

  if (!url) return null;
  const filename = `${(name || "resume").replace(/[^\w.\- ]+/g, "_")}.pdf`;

  const openInTab = () => {
    const href = URL.createObjectURL(state.blob);
    window.open(href, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(href), 60000);
  };
  const download = () => {
    const href = URL.createObjectURL(state.blob);
    const a = Object.assign(document.createElement("a"), {
      href,
      download: filename,
    });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={name ? `Resume: ${name}` : "Resume"}
      wide
      footer={
        state.status === "ready" ? (
          <>
            <Button variant="outline" onClick={openInTab}>
              <ExternalLink className="h-4 w-4" />
              Open in new tab
            </Button>
            <Button onClick={download}>
              <Download className="h-4 w-4" />
              Download
            </Button>
          </>
        ) : null
      }
    >
      {state.status === "loading" && (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
          <Spinner className="h-5 w-5 text-brand" />
          Loading resume…
        </div>
      )}
      {state.status === "error" && (
        <div className="py-12 text-center">
          <p className="text-sm text-rose-600">{state.error}</p>
          {!isInternalFile(url) && (
            <a
              className="btn-outline mt-4"
              href={fileUrl(url)}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink className="h-4 w-4" />
              Open original link
            </a>
          )}
        </div>
      )}
      {state.status === "ready" && (
        <Suspense
          fallback={
            <div className="flex justify-center py-20">
              <Spinner className="h-5 w-5 text-brand" />
            </div>
          }
        >
          <PdfViewer blob={state.blob} />
        </Suspense>
      )}
    </Modal>
  );
}
