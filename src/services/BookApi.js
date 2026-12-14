const SEARCH_URL = "https://openlibrary.org/search.json";
const COVERS_URL = "https://covers.openlibrary.org/b/id";
const FIELDS =
  "key,title,author_name,number_of_pages_median,cover_i,first_publish_year,isbn";

class BookApi {
  constructor(timeoutMs = 10000) {
    this.timeoutMs = timeoutMs;
  }

  static coverUrl(coverId, size = "M") {
    return coverId ? `${COVERS_URL}/${coverId}-${size}.jpg` : null;
  }

  static toBook(doc) {
    return {
      olKey: doc.key,
      title: doc.title,
      author: doc.author_name ? doc.author_name.join(", ") : "Unknown author",
      totalPages: doc.number_of_pages_median || 0,
      year: doc.first_publish_year || null,
      isbn: doc.isbn ? doc.isbn[0] : null,
      coverUrl: BookApi.coverUrl(doc.cover_i),
    };
  }

  async search(query, limit = 20) {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const params = new URLSearchParams({
      q: trimmed,
      fields: FIELDS,
      limit: String(limit),
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${SEARCH_URL}?${params}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Open Library error: ${response.status}`);
      }
      const data = await response.json();
      return data.docs.map((doc) => BookApi.toBook(doc));
    } finally {
      clearTimeout(timer);
    }
  }
}

export const bookApi = new BookApi();
export default BookApi;
