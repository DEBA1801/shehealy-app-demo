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

export function AuthLoadingState({ title, body }: LoadingCopy) {
  return (
    <main className={styles.shell}>
      <div className={`${styles.layout} ${styles.authLayout}`}>
        <section className={styles.panel}>
          <p className={styles.eyebrow}>Unified Access</p>
          <LoadingLine className={styles.title} />
          <div className={styles.featureStack}>
            <RepeatedSkeletonCards
              count={3}
              className={styles.featureCard}
              firstLineClassName={styles.bodyShort}
              secondLineClassName={styles.bodyMedium}
            />
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.stack}>
            <p className={styles.eyebrow}>{title}</p>
            <p className={styles.body}>{body}</p>
          </div>
          <div className={styles.modeRow}>
            <LoadingLine className={styles.modePill} />
            <LoadingLine className={styles.modePill} />
          </div>
          <div className={styles.fieldStack}>
            <div className={styles.field}>
              <LoadingLine className={styles.label} />
              <LoadingLine className={styles.input} />
            </div>
            <div className={styles.field}>
              <LoadingLine className={styles.label} />
              <LoadingLine className={styles.input} />
            </div>
            <div className={styles.field}>
              <LoadingLine className={styles.label} />
              <LoadingLine className={styles.input} />
            </div>
            <LoadingLine className={styles.primaryButton} />
          </div>
        </section>
      </div>
    </main>
  );
}

export function PortalScreenLoadingState({ eyebrow, title, body }: LoadingCopy) {
  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <LoadingHero eyebrow={eyebrow} title={title} body={body} />
        <section className={styles.grid}>
          <article className={styles.card}>
            <div className={styles.panelRow}>
              <LoadingLine className={styles.bodyShort} />
              <LoadingLine className={styles.pill} />
            </div>
            <div className={styles.listStack}>
              <RepeatedSkeletonCards count={2} className={styles.miniCard} />
            </div>
          </article>
          <article className={styles.card}>
            <div className={styles.panelRow}>
              <LoadingLine className={styles.bodyShort} />
              <LoadingLine className={styles.pill} />
            </div>
            <div className={styles.listStack}>
              <RepeatedSkeletonCards count={2} className={styles.miniCard} />
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}

export function ChatScreenLoadingState({ eyebrow, title, body }: LoadingCopy) {
  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <LoadingHero eyebrow={eyebrow} title={title} body={body} />
        <section className={styles.card}>
          <div className={styles.chatTranscript}>
            <div className={`${styles.bubble} ${styles.bubbleAssistant}`} />
            <div className={`${styles.bubble} ${styles.bubbleUser}`} />
            <div className={`${styles.bubble} ${styles.bubbleAssistant}`} />
          </div>
        </section>
        <section className={styles.card}>
          <div className={styles.composer}>
            <LoadingLine className={styles.composerInput} />
            <LoadingLine className={styles.composerButton} />
          </div>
        </section>
      </div>
    </main>
  );
}

export function DetailScreenLoadingState({ eyebrow, title, body }: LoadingCopy) {
  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <LoadingHero eyebrow={eyebrow} title={title} body={body} />
        <section className={styles.card}>
          <div className={styles.listStack}>
            <article className={styles.miniCard}>
              <LoadingLine className={styles.bodyShort} />
              <LoadingLine className={styles.bodyMedium} />
              <LoadingLine className={styles.bodyShort} />
            </article>
            <article className={styles.miniCard}>
              <LoadingLine className={styles.bodyMedium} />
              <LoadingLine className={styles.bodyShort} />
            </article>
          </div>
        </section>
      </div>
    </main>
  );
}
