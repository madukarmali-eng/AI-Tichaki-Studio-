
const ADMIN_EMAIL = "madukarmali@gmail.com";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

// Google ID Token तपासणी
async function verifyAdmin(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ")
    ? auth.slice(7)
    : "";

  if (!token || !env.GOOGLE_CLIENT_ID) return false;

  try {
    const response = await fetch(
      "https://oauth2.googleapis.com/tokeninfo?id_token=" +
      encodeURIComponent(token)
    );

    if (!response.ok) return false;

    const user = await response.json();

    return (
      user.aud === env.GOOGLE_CLIENT_ID &&
      user.email === ADMIN_EMAIL &&
      user.email_verified === "true" &&
      Number(user.exp) > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}

function validUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const db = env.LIBRARY_DB;

  if (!db) {
    return json({ success: false, error: "Database binding missing" }, 500);
  }

  const method = request.method;

  try {
    // सर्व वापरकर्त्यांना पुस्तके पाहता येतील
    if (method === "GET") {
      const result = await db.prepare(
        "SELECT id, title, category, description, url, created_at FROM books ORDER BY id DESC"
      ).all();

      return json({ success: true, books: result.results || [] });
    }

    // इतर सर्व बदलांसाठी Admin पडताळणी
    if (!["POST", "PUT", "DELETE"].includes(method)) {
      return json({ success: false, error: "Method not allowed" }, 405);
    }

    const isAdmin = await verifyAdmin(request, env);

    if (!isAdmin) {
      return json({ success: false, error: "Admin access denied" }, 403);
    }

    // पुस्तक Add
    if (method === "POST") {
      const body = await request.json();

      const title = String(body.title || "").trim();
      const category = String(body.category || "").trim();
      const description = String(body.description || "").trim();
      const url = String(body.url || "").trim();

      if (!title || !category || !url) {
        return json({ success: false, error: "Required fields missing" }, 400);
      }

      if (title.length > 200 || category.length > 100 ||
          description.length > 2000 || !validUrl(url)) {
        return json({ success: false, error: "Invalid book details or URL" }, 400);
      }

      const result = await db.prepare(
        "INSERT INTO books (title, category, description, url) VALUES (?, ?, ?, ?)"
      ).bind(title, category, description, url).run();

      return json({
        success: true,
        message: "Book added successfully",
        id: result.meta.last_row_id
      }, 201);
    }

    // पुस्तक Edit
    if (method === "PUT") {
      const body = await request.json();
      const id = Number(body.id);
      const title = String(body.title || "").trim();
      const category = String(body.category || "").trim();
      const description = String(body.description || "").trim();
      const url = String(body.url || "").trim();

      if (!Number.isInteger(id) || id < 1 || !title || !category || !url) {
        return json({ success: false, error: "Invalid book details" }, 400);
      }

      if (title.length > 200 || category.length > 100 ||
          description.length > 2000 || !validUrl(url)) {
        return json({ success: false, error: "Invalid book details or URL" }, 400);
      }

      const result = await db.prepare(
        "UPDATE books SET title = ?, category = ?, description = ?, url = ? WHERE id = ?"
      ).bind(title, category, description, url, id).run();

      return json({ success: true, changes: result.meta.changes });
    }

    // पुस्तक Delete
    if (method === "DELETE") {
      const body = await request.json();
      const id = Number(body.id);

      if (!Number.isInteger(id) || id < 1) {
        return json({ success: false, error: "Invalid book ID" }, 400);
      }

      const result = await db.prepare(
        "DELETE FROM books WHERE id = ?"
      ).bind(id).run();

      return json({ success: true, changes: result.meta.changes });
    }

  } catch (error) {
    return json({
      success: false,
      error: "Library operation failed"
    }, 500);
  }
}
