const DB_NAME = "reader-tracker";
const DB_VERSION = 1;
const BOOKS_STORE = "books";

export const BOOK_STATUS = {
  WANT: "want",
  READING: "reading",
  FINISHED: "finished",
};

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

class Database {
  constructor() {
    this.dbPromise = null;
  }

  open() {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(BOOKS_STORE)) {
            const store = db.createObjectStore(BOOKS_STORE, {
              keyPath: "id",
              autoIncrement: true,
            });
            store.createIndex("status", "status");
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    return this.dbPromise;
  }

  async store(mode = "readonly") {
    const db = await this.open();
    return db.transaction(BOOKS_STORE, mode).objectStore(BOOKS_STORE);
  }

  async getAllBooks() {
    const store = await this.store();
    const books = await promisify(store.getAll());
    return books.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getBooksByStatus(status) {
    const store = await this.store();
    return promisify(store.index("status").getAll(status));
  }

  async getBook(id) {
    const store = await this.store();
    return promisify(store.get(Number(id)));
  }

  async addBook(data) {
    const now = Date.now();
    const book = {
      title: data.title,
      author: data.author || "Unknown author",
      totalPages: Number(data.totalPages) || 0,
      pagesRead: 0,
      status: data.status || BOOK_STATUS.WANT,
      coverUrl: data.coverUrl || null,
      coverPhoto: null,
      isbn: data.isbn || null,
      notes: [],
      quotes: [],
      createdAt: now,
      updatedAt: now,
    };
    const store = await this.store("readwrite");
    const id = await promisify(store.add(book));
    return { ...book, id };
  }

  async updateBook(book) {
    const updated = { ...book, updatedAt: Date.now() };
    const store = await this.store("readwrite");
    await promisify(store.put(updated));
    return updated;
  }

  async deleteBook(id) {
    const store = await this.store("readwrite");
    return promisify(store.delete(Number(id)));
  }

  async updateProgress(id, pagesRead) {
    const book = await this.getBook(id);
    const pages = Math.max(
      0,
      Math.min(Number(pagesRead) || 0, book.totalPages || Infinity),
    );
    let status = book.status;
    if (book.totalPages && pages >= book.totalPages) {
      status = BOOK_STATUS.FINISHED;
    } else if (pages > 0) {
      status = BOOK_STATUS.READING;
    }
    return this.updateBook({ ...book, pagesRead: pages, status });
  }

  async addNote(id, text) {
    const book = await this.getBook(id);
    const note = { id: crypto.randomUUID(), text, createdAt: Date.now() };
    return this.updateBook({ ...book, notes: [note, ...book.notes] });
  }

  async deleteNote(id, noteId) {
    const book = await this.getBook(id);
    return this.updateBook({
      ...book,
      notes: book.notes.filter((n) => n.id !== noteId),
    });
  }

  async addQuote(id, text, page) {
    const book = await this.getBook(id);
    const quote = {
      id: crypto.randomUUID(),
      text,
      page: Number(page) || null,
      createdAt: Date.now(),
    };
    return this.updateBook({ ...book, quotes: [quote, ...book.quotes] });
  }

  async deleteQuote(id, quoteId) {
    const book = await this.getBook(id);
    return this.updateBook({
      ...book,
      quotes: book.quotes.filter((q) => q.id !== quoteId),
    });
  }
}

export const db = new Database();
