import type { PageContent } from './content';

export function breadcrumbListItem(name: string, url: string, position: number) {
  return {
    '@type': 'ListItem',
    position,
    name,
    item: { '@type': 'WebPage', '@id': url, name, url },
  };
}

export function faqEntities(entries: PageContent['faq']) {
  return (entries ?? []).map(({ question, answer }) => ({
    '@type': 'Question',
    name: question,
    acceptedAnswer: { '@type': 'Answer', text: answer },
  }));
}

type LocalizedFields = {
  language: string;
  canonical: string;
  localizedHome: string;
  homeTitle: string;
  h1: string;
  description: string;
  faq: PageContent['faq'];
};

// Both the export and live switches use the same projection. Keep the brand,
// publisher references, prices and revision dates from the server's graph.
export function localizedGraphText(graph: Record<string, unknown>, fields: LocalizedFields) {
  const { language, canonical, localizedHome, homeTitle, h1, description, faq } = fields;
  const page = { url: canonical, inLanguage: language };
  let nodes = graph['@graph'];
  // The analyzer and studio can switch in place. Their language alternates
  // point to fully rendered HTML and their respective entity graphs differ.
  if (Array.isArray(nodes)) {
    const app = nodes.find((node) => node['@type'] === 'SoftwareApplication');
    if (app && canonical === localizedHome && !nodes.some((node) => node['@type'] === 'WebSite')) {
      const site = new URL('/', canonical).href;
      const publisher = { '@id': site + '#organization' };
      nodes = [
        { ...app, name: app.publisher.name },
        { '@type': 'FAQPage' },
        {
          '@type': 'Organization',
          ...publisher,
          name: app.publisher.name,
          url: site,
          logo: site + 'apple-touch-icon.png',
        },
        { '@type': 'WebSite', '@id': site + '#website', name: app.publisher.name, url: site, publisher },
      ];
    } else if (
      app &&
      canonical === localizedHome + 'studio/' &&
      nodes.some((node) => node['@type'] === 'WebSite')
    ) {
      nodes = [
        app,
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            breadcrumbListItem(homeTitle, localizedHome, 1),
            breadcrumbListItem(h1, canonical, 2),
          ],
        },
      ];
    }
  }
  const localized = Array.isArray(nodes)
    ? nodes.map((node) => {
        switch (node['@type']) {
          case 'SoftwareApplication':
            return {
              ...node,
              ...page,
              '@id': canonical + '#app',
              name: canonical === localizedHome ? node.name : h1,
              description,
            };
          case 'FAQPage':
            return { ...node, ...page, '@id': canonical + '#faq', mainEntity: faqEntities(faq) };
          case 'WebSite':
            return { ...node, inLanguage: language, description };
          case 'WebPage':
          case 'AboutPage':
          case 'ContactPage':
            return { ...node, ...page, name: h1, description };
          case 'BreadcrumbList':
            // Leave deeper, authored navigation trails intact.
            if (node.itemListElement?.length !== 2) return node;
            return {
              ...node,
              itemListElement: [
                breadcrumbListItem(homeTitle, localizedHome, 1),
                breadcrumbListItem(h1, canonical, 2),
              ],
            };
          default:
            return node;
        }
      })
    : nodes;
  return JSON.stringify({ ...graph, '@graph': localized }).replace(/</g, '\\u003c');
}
