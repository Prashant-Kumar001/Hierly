import { Download, ExternalLink } from 'lucide-react';
import { Modal } from './ui';

// Inline PDF viewer. Falls back to a link when the browser can't render PDFs in an iframe.
export default function ResumeViewerModal({ url, name, open, onClose }) {
  if (!url) return null;
  return (
    <Modal open={open} onClose={onClose} title={name ? `Resume - ${name}` : 'Resume'} wide
      footer={<>
        <a className="btn-outline" href={url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Open in new tab</a>
        <a className="btn-primary" href={url} download><Download className="h-4 w-4" />Download</a>
      </>}>
      <iframe title="Resume preview" src={`${url}#toolbar=0&navpanes=0`} className="h-[65vh] w-full rounded-lg border border-line bg-white" />
      <p className="mt-2 text-xs text-muted">Preview not loading? Use “Open in new tab”.</p>
    </Modal>
  );
}
