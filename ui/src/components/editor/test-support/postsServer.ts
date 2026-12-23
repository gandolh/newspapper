interface SentPost {
  markup: string;
  theme?: string;
  key?: string;
  basedOn?: string | null;
}

export const LINE = "This post was changed somewhere else.";

const versionOf = (post: { markup: string; theme: string }) => `${post.theme}/${post.markup}`;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export function postsServer(stored: string[]) {
  const posts = new Map(stored.map((markup, i) => [i + 1, markup]));
  const themes = new Map<number, string>();
  const named = new Map<string, number>();

  const post = (id: number) => {
    const text = { markup: posts.get(id) ?? "", theme: themes.get(id) ?? "t" };
    return { id, ...text, version: versionOf(text) };
  };

  function respond(path: string, method: string, body: string): Response {
    if (method === "GET") return json(200, post(Number(path.split("/").at(-1))));
    const sent = JSON.parse(body) as SentPost;
    const known = method === "PUT" ? Number(path.split("/").at(-1)) : named.get(sent.key ?? "");
    const id = known ?? Math.max(0, ...posts.keys()) + 1;
    if (known !== undefined && sent.basedOn !== undefined && sent.basedOn !== post(id).version) {
      return json(409, { error: LINE, post: post(id) });
    }
    if (sent.key) named.set(sent.key, id);
    posts.set(id, sent.markup);
    if (sent.theme) themes.set(id, sent.theme);
    return json(method === "PUT" ? 200 : 201, post(id));
  }

  return { posts, themes, respond };
}

export function watchForTheLine(): { seen: boolean; stop: () => void } {
  const watch = { seen: false, stop: () => observer.disconnect() };
  const observer = new MutationObserver(() => {
    watch.seen ||= document.body.textContent.includes(LINE);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return watch;
}
