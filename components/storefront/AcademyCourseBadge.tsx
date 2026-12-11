import styles from "./academy-course-badge.module.css";

export default function AcademyCourseBadge({ className = "", prominent = false }: { className?: string; prominent?: boolean }) {
  return (
    <span className={`${styles.badge} ${className}`} data-linkwe-course-certified data-prominent={prominent}
      title="Completed LinkWe’s vendor training. This is not business or identity verification.">
      <svg className={styles.seal} viewBox="0 0 40 46" aria-hidden="true" focusable="false">
        <path d="m11 27-3 17 7-4 4 5 2-15m5-3 6 17-7-4-5 5-1-15" fill="#A74718" stroke="#74330D" strokeWidth=".7" />
        <path d="m12 32-2 9 5-3 3 4m10-10 2 9-5-3-3 4" fill="none" stroke="#E8A657" strokeWidth=".85" />
        <path d="m20 1.5 4 2.5 4.6-.25 2.65 3.85 4.25 1.9.7 4.55 2.7 3.65-1.6 4.23.4 4.61-3.77 2.67-1.85 4.24-4.62.52-3.91 2.5-4.38-1.64-4.47 1.17-3.53-2.98-4.57-.99-1.44-4.33L2.1 25l.85-4.6L1.8 16l3.13-3.31 1.16-4.45 4.43-1.45 3.02-3.52 4.63.44Z"
          fill="#E9AF56" stroke="#A74E16" strokeWidth="1.15" strokeLinejoin="round" />
        <circle cx="20" cy="19" r="13.2" fill="#3F2116" stroke="#FFF1C6" strokeWidth="1.25" />
        <circle cx="20" cy="19" r="10.9" fill="none" stroke="#C4813E" strokeWidth=".65" strokeDasharray="1 1.2" />
        <path d="m11.1 17.4 8.9-4.05 8.9 4.05L20 21.5l-8.9-4.1Zm3 2v3.65c2.2 2.4 9.6 2.4 11.8 0V19.4m2.45-1.8v4.05" fill="none"
          stroke="#FDE9AE" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={styles.wordmark}>
        <small aria-hidden="true">LINKWE ACADEMY</small>
        <b>LinkWe Course Certified</b>
      </span>
    </span>
  );
}
