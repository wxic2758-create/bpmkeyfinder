import type { NativeRouteProps } from "./registry";
import { Header, Section, FAQ } from "./Sections";

export default function Pricing({ content }: NativeRouteProps) {
  return (
    <main id="main" className="track-page">
      <Header c={content} />
      {content.sections.map((section) => (
        <Section key={section.id} s={section} />
      ))}
      <FAQ c={content} />
      <p className="page-cta-row">
        <a className="cta-link" href="/">
          Check a track free
        </a>
      </p>
    </main>
  );
}
