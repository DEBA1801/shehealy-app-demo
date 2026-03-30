import styles from '@/src/shared/components/ProfilePhoto.module.css';

type ProfilePhotoProps = {
  src: string | null;
  alt: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
};

export default function ProfilePhoto({
  src,
  alt,
  size = 'md',
  className,
}: ProfilePhotoProps) {
  const rootClassName = [styles.root, styles[size], className].filter(Boolean).join(' ');

  return (
    <div className={rootClassName} aria-hidden={src ? undefined : true}>
      {src ? (
        <img className={styles.image} src={src} alt={alt} />
      ) : (
        <div className={styles.placeholder}>
          <svg
            className={styles.icon}
            viewBox="0 0 64 64"
            fill="none"
            role="img"
            aria-label={alt}
          >
            <circle cx="32" cy="24" r="12" fill="currentColor" opacity="0.9" />
            <path
              d="M14 54c2.7-9.6 10-14.4 18-14.4S47.3 44.4 50 54"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </div>
  );
}
