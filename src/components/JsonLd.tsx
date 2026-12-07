/** Données structurées schema.org ; « < » échappé pour qu'aucun nom ne puisse fermer la balise. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
