import styles from '@/src/components/AppLoadingStates.module.css';

type LoadingCopy = {
  eyebrow?: string;
  title: string;
  body: string;
};

function LoadingHero({ eyebrow, title, body }: LoadingCopy) {
  return (
    <section className={styles.hero}>
      <div>
        {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
        <div className={`${styles.line} ${styles.title}`} />
        <div className={`${styles.line} ${styles.bodyMedium} ${styles.body}`} />
        <div className={`${styles.line} ${styles.bodyShort}`} />
      </div>
      <div className={styles.actions}>
        <div className={`${styles.line} ${styles.button}`} />
        <div className={`${styles.line} ${styles.buttonSecondary}`} />
      </div>
      <div>
        <p className={styles.body}>{body}</p>
      </div>
    </section>
  );
}

export function AuthLoadingState({ title, body }: LoadingCopy) {
  return (
    <main className={styles.shell}>
      <div className={`${styles.layout} ${styles.authLayout}`}>
        <section className={styles.panel}>
          <p className={styles.eyebrow}>Unified Access</p>
          <div className={`${styles.line} ${styles.title}`} />
          <div className={styles.featureStack}>
            <article className={styles.featureCard}>
              <div className={`${styles.line} ${styles.bodyShort}`} />
              <div className={`${styles.line} ${styles.bodyMedium}`} />
            </article>
            <article className={styles.featureCard}>
              <div className={`${styles.line} ${styles.bodyShort}`} />
              <div className={`${styles.line} ${styles.bodyMedium}`} />
            </article>
            <article className={styles.featureCard}>
              <div className={`${styles.line} ${styles.bodyShort}`} />
              <div className={`${styles.line} ${styles.bodyMedium}`} />
            </article>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.stack}>
            <p className={styles.eyebrow}>{title}</p>
            <p className={styles.body}>{body}</p>
          </div>
          <div className={styles.modeRow}>
            <div className={`${styles.line} ${styles.modePill}`} />
            <div className={`${styles.line} ${styles.modePill}`} />
          </div>
          <div className={styles.fieldStack}>
            <div className={styles.field}>
              <div className={`${styles.line} ${styles.label}`} />
              <div className={`${styles.line} ${styles.input}`} />
            </div>
            <div className={styles.field}>
              <div className={`${styles.line} ${styles.label}`} />
              <div className={`${styles.line} ${styles.input}`} />
            </div>
            <div className={styles.field}>
              <div className={`${styles.line} ${styles.label}`} />
              <div className={`${styles.line} ${styles.input}`} />
            </div>
            <div className={`${styles.line} ${styles.primaryButton}`} />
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
              <div className={`${styles.line} ${styles.bodyShort}`} />
              <div className={`${styles.line} ${styles.pill}`} />
            </div>
            <div className={styles.listStack}>
              <div className={styles.miniCard}>
                <div className={`${styles.line} ${styles.bodyMedium}`} />
                <div className={`${styles.line} ${styles.bodyShort}`} />
              </div>
              <div className={styles.miniCard}>
                <div className={`${styles.line} ${styles.bodyMedium}`} />
                <div className={`${styles.line} ${styles.bodyShort}`} />
              </div>
            </div>
          </article>
          <article className={styles.card}>
            <div className={styles.panelRow}>
              <div className={`${styles.line} ${styles.bodyShort}`} />
              <div className={`${styles.line} ${styles.pill}`} />
            </div>
            <div className={styles.listStack}>
              <div className={styles.miniCard}>
                <div className={`${styles.line} ${styles.bodyMedium}`} />
                <div className={`${styles.line} ${styles.bodyShort}`} />
              </div>
              <div className={styles.miniCard}>
                <div className={`${styles.line} ${styles.bodyMedium}`} />
                <div className={`${styles.line} ${styles.bodyShort}`} />
              </div>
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
            <div className={`${styles.line} ${styles.composerInput}`} />
            <div className={`${styles.line} ${styles.composerButton}`} />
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
            <div className={styles.miniCard}>
              <div className={`${styles.line} ${styles.bodyShort}`} />
              <div className={`${styles.line} ${styles.bodyMedium}`} />
              <div className={`${styles.line} ${styles.bodyShort}`} />
            </div>
            <div className={styles.miniCard}>
              <div className={`${styles.line} ${styles.bodyMedium}`} />
              <div className={`${styles.line} ${styles.bodyShort}`} />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
