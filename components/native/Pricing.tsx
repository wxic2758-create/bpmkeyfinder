import type { NativeRouteProps } from "./registry";
import { Header, Section, FAQ } from "./Sections";
import { useHomeLocale } from '../../lib/home-i18n';
import { usePageCopy } from '../../lib/page-i18n';

export default function Pricing({ content }: NativeRouteProps) {
  const copy = usePageCopy();
  const { href } = useHomeLocale();
  return (
    <main id="main" className="track-page">
      <Header c={content} />
      {content.sections.map((section) => (
        <Section key={section.id} s={section} />
      ))}
      <FAQ c={content} />
      <p className="page-cta-row">
        <a className="cta-link" href={href('/')}>
          {copy['pricing.freeCta']}
        </a>
      </p>
    </main>
  );
}
