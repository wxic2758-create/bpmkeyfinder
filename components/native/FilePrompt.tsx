'use client';

import { useHomeLocale } from '../../lib/home-i18n';

export default function FilePrompt({ invite = false }: { invite?: boolean }) {
  const { t } = useHomeLocale();
  return (
    <>
      <h2>
        {invite ? (
          t.invite
        ) : (
          <>
            <span className="desktop-prompt">{t.dropTitle}</span>
            <span className="touch-prompt">{t.toolTitle}</span>
          </>
        )}
      </h2>
      <p className="formats">
        <bdi dir="ltr">MP3, WAV, FLAC, M4A</bdi>
        <span aria-hidden="true">·</span>
        <bdi>{t.fileDuration}</bdi>
        <span aria-hidden="true">·</span>
        <bdi>{t.fileRules}</bdi>
      </p>
    </>
  );
}
