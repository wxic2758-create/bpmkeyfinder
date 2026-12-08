import type { NativeRouteProps } from "./registry";
import { Header, Section, FAQ } from "./Sections";
import Analyzer from "./Analyzer";

export default function Home({ content }: NativeRouteProps) {
  return (
    <main id="main" className="track-page">
      <Header c={content} />
      <Analyzer />
      {content.sections.map((section) => (
        <Section key={section.id} s={section} />
      ))}
      <FAQ c={content} />
    </main>
  );
}
