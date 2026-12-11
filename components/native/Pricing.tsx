import type { NativeRouteProps } from "./registry";
import { Header, Section, FAQ } from "./Sections";
import { usePageCopy } from '../../lib/page-i18n';

export default function Pricing({ content }: NativeRouteProps) {
  const copy = usePageCopy();
  return (
    <main id="main" className="track-page">
      <Header c={content} />
      {content.sections.map((section) => (
        <Section key={section.id} s={section} />
      ))}
      <FAQ c={content} />
      <p className="page-cta-row">
        <a className="cta-link" href="/">
          {copy['pricing.freeCta']}
        </a>
      </p>
    </main>
  );
}
