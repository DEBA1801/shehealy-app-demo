import styles from '@/src/shared/components/AppLoadingStates.module.css';

type LoadingCopy = {
  eyebrow?: string;
  title: string;
  body: string;
};

type SpinnerLoadingCopy = {
  label?: string;
};

function LoadingLine({ className }: { className: string }) {
  return <div className={`${styles.line} ${className}`} />;
}

function RepeatedSkeletonCards({
  count,
  className,
  firstLineClassName = styles.bodyMedium,
  secondLineClassName = styles.bodyShort,
}: {
  count: number;
  className: string;
  firstLineClassName?: string;
  secondLineClassName?: string;
}) {
  return Array.from({ length: count }, (_, index) => (
    <article key={index} className={className}>
      <LoadingLine className={firstLineClassName} />
      <LoadingLine className={secondLineClassName} />
    </article>
  ));
}

function LoadingHero({ eyebrow, title: _title, body }: LoadingCopy) {
  return (
    <section className={styles.hero}>
      <div>
        {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
        <LoadingLine className={styles.title} />
        <LoadingLine className={`${styles.bodyMedium} ${styles.body}`} />
        <LoadingLine className={styles.bodyShort} />
      </div>
      <div className={styles.actions}>
        <LoadingLine className={styles.button} />
        <LoadingLine className={styles.buttonSecondary} />
      </div>
      <div>
        <p className={styles.body}>{body}</p>
      </div>
    </section>
  );
}

export function SimpleSpinnerLoadingState({
  label = 'Loading SheHealy',
}: SpinnerLoadingCopy) {
  return (
    <main className={styles.spinnerShell}>
      <div className={styles.spinnerWrap} role="status" aria-label={label}>
        <span className={styles.spinnerRing} />
        <span className={styles.spinnerCore} />
        <span className={styles.spinnerPulse} />
        <span className={styles.srOnly}>{label}</span>
      </div>
    </main>
  );
}

export function AuthLoadingState({ title, body: _body }: LoadingCopy) {
  return (
    <main className={styles.spinnerShell}>
      <div className={styles.spinnerWrap} role="status" aria-label={title}>
        <span className={styles.spinnerRing} />
        <span className={styles.spinnerCore} />
        <span className={styles.spinnerPulse} />
        <span className={styles.srOnly}>{title}</span>
      </div>
    </main>
  );
}

export function PortalScreenLoadingState({ eyebrow: _eyebrow, title, body: _body }: LoadingCopy) {
  return (
    <main className={styles.spinnerShell}>
      <div className={styles.spinnerWrap} role="status" aria-label={title}>
        <span className={styles.spinnerRing} />
        <span className={styles.spinnerCore} />
        <span className={styles.spinnerPulse} />
        <span className={styles.srOnly}>{title}</span>
      </div>
    </main>
  );
}

export function ChatScreenLoadingState({ eyebrow: _eyebrow, title, body: _body }: LoadingCopy) {
  return (
    <main className={styles.spinnerShell}>
      <div className={styles.spinnerWrap} role="status" aria-label={title}>
        <span className={styles.spinnerRing} />
        <span className={styles.spinnerCore} />
        <span className={styles.spinnerPulse} />
        <span className={styles.srOnly}>{title}</span>
      </div>
    </main>
  );
}

export function DetailScreenLoadingState({ eyebrow: _eyebrow, title, body: _body }: LoadingCopy) {
  return (
    <main className={styles.spinnerShell}>
      <div className={styles.spinnerWrap} role="status" aria-label={title}>
        <span className={styles.spinnerRing} />
        <span className={styles.spinnerCore} />
        <span className={styles.spinnerPulse} />
        <span className={styles.srOnly}>{title}</span>
      </div>
    </main>
  );
}


