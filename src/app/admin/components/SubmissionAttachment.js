import { ArrowUpRight, Download, FileText } from "lucide-react";
import styles from "../einvoice/registrations.module.css";

export default function SubmissionAttachment({ label, file, href }) {
  const previewHref = href && href + (href.includes("?") ? "&" : "?") + "view=inline";
  return (
    <div className={styles.attachment} role="group" aria-label={label}>
      <span className={styles.fileIcon}><FileText size={20} aria-hidden="true" /></span>
      <div className={styles.fileInfo}>
        <p>{label}</p>
        <span>{file?.name || "Not provided"}</span>
      </div>
      {file && (
        <div className={styles.fileActions}>
          <a className={styles.secondaryButton} href={previewHref} target="_blank" rel="noopener noreferrer">
            Open in new tab <ArrowUpRight size={15} aria-hidden="true" />
          </a>
          <a className={styles.secondaryButton} href={href} download={file.name}>
            <Download size={15} aria-hidden="true" /> Download file
          </a>
        </div>
      )}
    </div>
  );
}
