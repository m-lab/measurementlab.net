/**
 * schema.org JSON-LD builders for the data collection.
 *
 * The catalog page and each dataset detail page describe the same entities, so
 * they share these builders. The Dataset node emitted inside the catalog's `dataset`
 * array is identical to the one on the corresponding detail page, and both carry
 * the same `@id`.
 *
 * Note every URL here is derived from `siteConfig.url`. Until that points at the
 * production domain, the emitted graph describes the staging site — which is why
 * `JsonLd.astro` only renders in production builds.
 */

import type { CollectionEntry } from 'astro:content';
import { siteConfig } from '@lib/config';

type DatasetEntry = CollectionEntry<'data'>;

export const LICENSE_URL = 'https://creativecommons.org/publicdomain/zero/1.0/';

export const DC_SUBJECT = [
  'Internet measurement',
  'Network performance',
  'Broadband',
  'Open data',
];

export const MLAB_CREATOR = {
  '@type': 'Organization' as const,
  name: 'Measurement Lab',
  url: siteConfig.url,
  sameAs: [
    'https://www.wikidata.org/wiki/Q64928862',
    'https://github.com/m-lab',
  ],
};

export const keywordsFor = (ds: DatasetEntry['data']): string[] => [
  ...new Set([...DC_SUBJECT, ...(ds.keywords ?? [])]),
];

export const CATALOG_URL = `${siteConfig.url}/data/`;

export const datasetUrl = (id: string) => `${siteConfig.url}/data/${id}/`;

/** ISO 8601 interval, with an open end for ongoing collection. */
export const temporalCoverageOf = (
  ds: DatasetEntry['data']
): string | undefined => {
  const { temporalCoverageStart: start, temporalCoverageEnd: end } = ds;
  if (!start) return undefined;
  return `${start}/${end === 'present' || !end ? '..' : end}`;
};

/** gs:// is not dereferenceable by a crawler; point at the browser console instead. */
const contentUrlOf = (url: string) =>
  url.startsWith('gs://')
    ? `https://console.cloud.google.com/storage/browser/${url.replace('gs://', '')}`
    : url;

/**
 * A complete schema.org Dataset node.
 *
 * @param standalone - adds `@context`, for when this is the root node of its own
 *   <script> block. Nested nodes inherit the catalog's context and must omit it.
 */
export const buildDatasetNode = (
  ds: DatasetEntry,
  { standalone = false }: { standalone?: boolean } = {}
) => {
  const {
    title,
    description,
    spatialCoverage,
    hideLicense,
    accessPoints,
    documentationLinks,
    testRef,
  } = ds.data;

  const url = datasetUrl(ds.id);
  const temporalCoverage = temporalCoverageOf(ds.data);

  const distribution = (accessPoints ?? []).map((ap) => ({
    '@type': 'DataDownload',
    name: ap.label,
    ...(ap.description ? { description: ap.description } : {}),
    ...(ap.format ? { encodingFormat: ap.format } : {}),
    contentUrl: contentUrlOf(ap.url),
  }));

  return {
    ...(standalone ? { '@context': 'https://schema.org/' } : {}),
    '@type': 'Dataset',
    '@id': url,
    name: title,
    description,
    url,
    identifier: url,
    creator: MLAB_CREATOR,
    publisher: MLAB_CREATOR,
    maintainer: MLAB_CREATOR,
    inLanguage: 'en',
    ...(hideLicense ? {} : { license: LICENSE_URL }),
    isAccessibleForFree: true,
    keywords: keywordsFor(ds.data),
    includedInDataCatalog: {
      '@type': 'DataCatalog',
      '@id': CATALOG_URL,
      url: CATALOG_URL,
    },
    ...(spatialCoverage
      ? { spatialCoverage: { '@type': 'Place', name: spatialCoverage } }
      : {}),
    ...(temporalCoverage ? { temporalCoverage } : {}),
    ...(distribution.length > 0 ? { distribution } : {}),
    ...(testRef ? { isBasedOn: `${siteConfig.url}/tests/${testRef}/` } : {}),
    ...(documentationLinks?.length
      ? {
          subjectOf: documentationLinks.map((d) => ({
            '@type': 'WebPage',
            name: d.label,
            url: d.url,
          })),
        }
      : {}),
  };
};

// Characters that mean something to LaTeX and so cannot pass through untouched.
// Applied in a single pass — escaping `\` first and `{}` second would corrupt the
// `\textbackslash{}` the first step just produced.
const BIBTEX_ESCAPES: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  '&': '\\&',
  '%': '\\%',
  $: '\\$',
  '#': '\\#',
  _: '\\_',
  '{': '\\{',
  '}': '\\}',
  // Values sit inside a "quoted" field, where a bare " ends the field early
  '"': "''",
};

const bibtexEscape = (value: string) =>
  value
    .replace(/[\\~^&%$#_{}"]/g, (c) => BIBTEX_ESCAPES[c])
    .replace(/\s+/g, ' ')
    .trim();

/**
 * A BibTeX `@misc` entry for a dataset, in the citation format published on /data.
 *
 * `howpublished` is the dataset's own catalog page rather than an access point:
 * access-point URLs can be `gs://` paths, which are not dereferenceable and so
 * make a poor citation target. The access points are carried as `note` fields
 * instead, matching the note/note1/note2 example on /data.
 *
 * Note the URL comes from `siteConfig.url`, so until that points at the production
 * domain the emitted citation names the staging host.
 */
export const buildBibTeX = (ds: DatasetEntry): string => {
  const {
    title,
    description,
    temporalCoverageStart: start,
    temporalCoverageEnd: end,
    accessPoints = [],
  } = ds.data;

  const fields: [string, string][] = [
    ['author', '{Measurement Lab}'],
    // Braces protect the dataset's own capitalisation from BibTeX's title-casing
    ['title', `{${bibtexEscape(title)}}`],
  ];

  // Dropped entirely when coverage is unknown, rather than emitting "(undefined)"
  if (start) {
    fields.push(['year', end ? `(${start} -- ${end})` : `(${start})`]);
  }

  fields.push(
    ['howpublished', `\\url{${datasetUrl(ds.id)}}`],
    ['comment', bibtexEscape(description)]
  );

  accessPoints.forEach((ap, i) => {
    fields.push([
      i === 0 ? 'note' : `note${i}`,
      `${bibtexEscape(ap.label)} {\\tt ${bibtexEscape(ap.url)}}`,
    ]);
  });

  const body = fields
    .map(([name, value]) => `        ${name}="${value}"`)
    .join(',\n');

  return `@misc{${ds.id},\n${body}\n}`;
};

/** The DataCatalog node, embedding a full Dataset node per member. */
export const buildCatalogJsonLd = (datasets: DatasetEntry[]) => ({
  '@context': 'https://schema.org/',
  '@type': 'DataCatalog',
  '@id': CATALOG_URL,
  name: 'Measurement Lab Open Data Catalog',
  description:
    'Open Internet measurement datasets collected by Measurement Lab, released under CC0 1.0 Universal.',
  url: CATALOG_URL,
  identifier: CATALOG_URL,
  creator: MLAB_CREATOR,
  publisher: MLAB_CREATOR,
  maintainer: MLAB_CREATOR,
  inLanguage: 'en',
  license: LICENSE_URL,
  isAccessibleForFree: true,
  keywords: DC_SUBJECT,
  dataset: datasets.map((ds) => buildDatasetNode(ds)),
});
