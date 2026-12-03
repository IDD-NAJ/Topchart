import sanitize from "sanitize-html";

export function sanitizeArticle(content: string) {
  return sanitize(content, {
    allowedTags: ["p", "br", "h2", "h3", "h4", "ul", "ol", "li", "strong", "em", "b", "i", "a", "blockquote", "code", "pre", "hr", "figure", "figcaption", "img", "table", "thead", "tbody", "tr", "th", "td"],
    allowedAttributes: { a: ["href", "title"], img: ["src", "alt", "width", "height", "loading"], th: ["scope"] },
    allowedSchemes: ["https", "mailto", "tel"],
    allowProtocolRelative: false,
    transformTags: { img: sanitize.simpleTransform("img", { loading: "lazy" }) },
  });
}
