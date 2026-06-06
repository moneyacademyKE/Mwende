// functions/api/documents/[key].js

export async function onRequestGet(context) {
  const { env, params } = context;
  const key = params.key;

  if (!key) {
    return new Response("Missing file key.", { status: 400 });
  }

  try {
    const object = await env.DOCUMENTS.get(key);
    if (!object) {
      return new Response("Document not found.", { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    // Allow caching for documents
    headers.set("Cache-Control", "public, max-age=31536000");

    return new Response(object.body, {
      headers
    });
  } catch (err) {
    return new Response(err.message, { status: 500 });
  }
}
