import Image from "next/image";
import crownExcelLogo from "@/Components/Images/Mobile-logo.png";
import styles from "./PortalHeader.module.css";

export default function PortalHeader({ navClassName }) {
  return (
    <header className={styles.brandHeader}>
      <nav className={`${styles.brandNav} ${navClassName}`} aria-label="Crown Excel">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Load the homepage with its own security policy. */}
        <a className={styles.brandLink} href="/">
          <Image className={styles.brandLogo} src={crownExcelLogo} alt="Crown Excel" width={144} height={60} />
        </a>
      </nav>
    </header>
  );
}
