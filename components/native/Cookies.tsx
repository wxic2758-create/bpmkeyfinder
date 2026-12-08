import type { NativeRouteProps } from "./registry";
import { Header, Section, FAQ } from "./Sections";

export default function Cookies({ content }: NativeRouteProps) {
  return (
    <main id="main" className="track-page">
      <Header c={content} />
      {content.sections.map((section) => (
        <Section key={section.id} s={section} />
      ))}
      <FAQ c={content} />
    </main>
  );
}
