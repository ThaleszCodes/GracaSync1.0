import { useEffect, useMemo, useRef, useState } from "react";
import {
  Sun,
  Moon,
  CalendarDays,
  Church,
  HeartHandshake,
  Users,
  MoreHorizontal,
  ClipboardList,
  ChevronRight,
  LogOut,
  UserRound,
  Type,
  Wallet,
  ShieldCheck,
  HandHeart,
  MapPin,
  Settings,
  Heart,
  MessageCircle,
  Send,
  X,
  Copy,
  Check,
  Download,
  ExternalLink,
  Link2,
} from "lucide-react";
import { supabase as db } from "./supabase";
type R = Record<string, any>;

export function publicImageUrl(path: string) {
  return db.storage.from("church-branding").getPublicUrl(path).data.publicUrl;
}

export function Avatar({
  name,
  url,
  className = "",
}: {
  name?: string;
  url?: string;
  className?: string;
}) {
  const initial = (name || "G").trim().charAt(0).toUpperCase() || "G";
  return (
    <span className={`avatar ${className}`.trim()} aria-hidden="true">
      {url ? <img src={url} alt="" loading="lazy" /> : initial}
    </span>
  );
}

// Renders **negrito**, *itálico* and bare links. Everything is escaped first,
// so the resulting HTML is safe to inject.
export function richBody(text: string) {
  const esc = text.replace(/[&<>"']/g, (c) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[c] as string,
  );
  return esc
    .split(/\n{2,}/)
    .filter((par) => par.trim())
    .map((par) =>
      par
        .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
        .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
        .replace(
          /(https?:\/\/[^\s<]+)/g,
          '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>',
        )
        .replace(/\n/g, "<br/>"),
    );
}
const REACTIONS = [
  { kind: "love", emoji: "❤️", label: "Amei" },
  { kind: "pray", emoji: "🙏", label: "Orando" },
  { kind: "clap", emoji: "👏", label: "Amém" },
  { kind: "fire", emoji: "🔥", label: "Uau" },
  { kind: "like", emoji: "👍", label: "Curti" },
];
export function reactionEmoji(kind: string) {
  return REACTIONS.find((r) => r.kind === kind)?.emoji || "❤️";
}
function when(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function timeAgo(value: string) {
  const date = new Date(value);
  const seconds = (Date.now() - date.getTime()) / 1000;
  if (!Number.isFinite(seconds) || seconds < 0) return when(value);
  if (seconds < 60) return "agora";
  if (seconds < 3600) return `há ${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `há ${Math.floor(seconds / 3600)} h`;
  if (seconds < 604800) return `há ${Math.floor(seconds / 86400)} d`;
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

// Images keep their own aspect ratio: 16:9 stays 16:9, 4:4 stays 4:4.
export function PostImages({ images, title }: { images: R[]; title: string }) {
  const list = (Array.isArray(images) ? images : [])
    .filter((i) => i?.path)
    .slice(0, 6);
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  if (!list.length) return null;
  if (list.length === 1)
    return (
      <div className="post-images single">
        <img
          src={publicImageUrl(list[0].path)}
          alt={title}
          width={list[0].w || undefined}
          height={list[0].h || undefined}
          loading="lazy"
        />
      </div>
    );
  return (
    <div className="post-media">
      <div
        className="post-images carousel"
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(
            Math.min(
              list.length - 1,
              Math.max(0, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))),
            ),
          );
        }}
      >
        {list.map((img) => (
          <div className="slide" key={img.path}>
            <img
              src={publicImageUrl(img.path)}
              alt={title}
              width={img.w || undefined}
              height={img.h || undefined}
              loading="lazy"
            />
          </div>
        ))}
      </div>
      <span className="image-dots" aria-hidden="true">
        {list.map((img, i) => (
          <i key={img.path} className={i === index ? "on" : ""} />
        ))}
      </span>
      <span className="sr-only">
        Foto {index + 1} de {list.length}
      </span>
    </div>
  );
}

function ReactionSummary({ counts }: { counts: Record<string, number> }) {
  const entries = REACTIONS.filter((r) => counts[r.kind]);
  if (!entries.length) return null;
  return (
    <div className="reaction-summary" aria-label="Reações">
      {entries.map((r) => (
        <span key={r.kind}>
          <span aria-hidden="true">{r.emoji}</span> {counts[r.kind]}
        </span>
      ))}
    </div>
  );
}

function ReactionControl({
  mine,
  total,
  onPick,
}: {
  mine?: string;
  total: number;
  onPick: (kind: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const hold = useRef<number | undefined>(undefined);
  const hoverTimer = useRef<number | undefined>(undefined);
  const hovering = useRef(false);
  const suppress = useRef(false);
  const lastPick = useRef(0);

  useEffect(
    () => () => {
      window.clearTimeout(hold.current);
      window.clearTimeout(hoverTimer.current);
    },
    [],
  );

  const openLater = () => {
    if (!window.matchMedia?.("(hover: hover)").matches) return;
    hovering.current = true;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      if (hovering.current) setOpen(true);
    }, 260);
  };
  const closeLater = () => {
    hovering.current = false;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      setOpen(false);
      setHovered(null);
    }, 280);
  };
  const pick = (kind: string) => {
    // A single tap can surface as pointerup + click; only the first counts.
    if (Date.now() - lastPick.current < 400) return;
    lastPick.current = Date.now();
    hovering.current = false;
    window.clearTimeout(hoverTimer.current);
    onPick(mine === kind ? null : kind);
    setOpen(false);
    setHovered(null);
  };

  // While the picker is open, releasing the finger over an emoji picks it.
  // Mouse releases are handled by the button click, so they are ignored here.
  useEffect(() => {
    if (!open) return;
    const up = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const node = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest?.("[data-reaction]");
      const kind = node?.getAttribute("data-reaction");
      if (kind) pick(kind);
      setOpen(false);
      setHovered(null);
    };
    document.addEventListener("pointerup", up);
    return () => document.removeEventListener("pointerup", up);
  }, [open, mine, onPick]);

  return (
    <div
      className="reaction-zone"
      onMouseEnter={openLater}
      onMouseLeave={closeLater}
    >
      {open && (
        <div
          className="reaction-picker"
          role="menu"
          aria-label="Escolha uma reação"
          onMouseEnter={() => {
            hovering.current = true;
            window.clearTimeout(hoverTimer.current);
          }}
        >
          {REACTIONS.map((r) => (
            <button
              key={r.kind}
              type="button"
              role="menuitem"
              data-reaction={r.kind}
              className={hovered === r.kind ? "hover" : ""}
              title={r.label}
              aria-label={r.label}
              onMouseEnter={() => setHovered(r.kind)}
              onClick={() => pick(r.kind)}
            >
              <span aria-hidden="true">{r.emoji}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className={"post-action" + (mine ? " active" : "")}
        aria-pressed={!!mine}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse") return;
          hold.current = window.setTimeout(() => {
            suppress.current = true;
            setHovered(null);
            setOpen(true);
          }, 380);
        }}
        onPointerUp={() => window.clearTimeout(hold.current)}
        onPointerCancel={() => window.clearTimeout(hold.current)}
        onPointerLeave={() => window.clearTimeout(hold.current)}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          if (suppress.current) {
            suppress.current = false;
            return;
          }
          if (!open) onPick(mine ? null : "love");
        }}
      >
        {mine ? (
          <span className="reaction-emoji" aria-hidden="true">
            {reactionEmoji(mine)}
          </span>
        ) : (
          <Heart size={22} />
        )}
        <span className="action-label">
          {mine ? REACTIONS.find((r) => r.kind === mine)?.label : "Curtir"}
        </span>
        {total > 0 && <b className="action-count">{total}</b>}
      </button>
    </div>
  );
}

function Comments({
  open,
  onClose,
  announcementId,
  title,
  list,
  profile,
  manager,
  onComment,
  onDelete,
}: R) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focus = window.setTimeout(
      () => input.current?.focus({ preventScroll: true }),
      240,
    );
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
      window.clearTimeout(focus);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="comments-backdrop" role="presentation" onClick={onClose}>
      <div
        className="comments-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Comentários de ${title || "aviso"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="comments-grab" aria-hidden="true" />
        <header className="comments-head">
          <h2>
            Comentários
            {list.length > 0 && <span> {list.length}</span>}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Fechar comentários"
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </header>
        <div className="comments-scroll">
          {!list.length && (
            <p className="comments-empty">
              Nenhum comentário ainda. Comece a conversa.
            </p>
          )}
          {list.map((c: R) => (
            <div className="comment" key={c.id}>
              <Avatar
                name={c.author_name}
                url={c.author_avatar_url}
                className="comment-avatar"
              />
              <div className="comment-body">
                <div className="comment-head">
                  <strong>{c.author_name || "Membro"}</strong>
                  <small>{when(c.created_at)}</small>
                </div>
                <p>{c.body}</p>
              </div>
              {(c.user_id === profile?.id || manager) && (
                <button
                  type="button"
                  className="comment-delete"
                  aria-label="Excluir comentário"
                  onClick={() => onDelete(c.id)}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
        <form
          className="comment-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const body = text.trim();
            if (!body || sending) return;
            setSending(true);
            await onComment(announcementId, body);
            setText("");
            setSending(false);
          }}
        >
          <Avatar
            name={profile?.full_name}
            url={profile?.avatar_url}
            className="comment-me"
          />
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            placeholder="Escreva um comentário…"
            aria-label="Escreva um comentário"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            aria-label="Enviar comentário"
          >
            <Send size={17} />
          </button>
        </form>
      </div>
    </div>
  );
}

function ShareSheet({ post, church, onClose }: R) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/p/${post.id}`;
  const text = `${post.title} · ${church?.name || "GraçaSync"}`;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copie o link do aviso:", url);
    }
  };
  return (
    <div className="share-backdrop" onClick={onClose} role="presentation">
      <div
        className="share-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2 id="share-title">Compartilhar aviso</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Fechar"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <p className="share-note">
          O link mostra <strong>somente esta postagem</strong> para quem não usa o
          app.
        </p>
        <div className="share-link">
          <Link2 size={17} aria-hidden="true" />
          <span>{url}</span>
          <button type="button" onClick={copy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <div className="share-targets">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
          >
            Telegram
          </a>
          <a
            href={`mailto:?subject=${encodeURIComponent(post.title)}&body=${encodeURIComponent(`${text}\n${url}`)}`}
          >
            E-mail
          </a>
          {"share" in navigator && (
            <button
              type="button"
              onClick={() =>
                navigator
                  .share({ title: post.title, text, url })
                  .catch(() => {})
              }
            >
              Mais opções
            </button>
          )}
        </div>
        <div className="share-actions">
          <a className="button-link" href={url} target="_blank" rel="noreferrer">
            <ExternalLink size={17} /> Ver postagem pública
          </a>
          <a className="button-link primary" href="/baixar">
            <Download size={17} /> Baixar o app
          </a>
        </div>
      </div>
    </div>
  );
}

export function Dove() {
  return (
    <svg className="dove" viewBox="0 0 48 44" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4 5c12 0 20 8 23 17 2-9 7-13 13-11l6-5-1 9-5 3c-2 13-13 23-27 19-5-1-9-4-11-8 6 1 11 0 15-2C8 23 4 15 4 5Z"
      />
      <circle cx="38" cy="14" r="1.2" fill="white" />
    </svg>
  );
}
export const tabs: [string, string, typeof Church][] = [
  ["home", "Início", Church],
  ["church", "Igreja", Church],
  ["events", "Encontros", CalendarDays],
  ["community", "Comunidade", Users],
  ["more", "Mais", MoreHorizontal],
];
export function MoreView({
  profile,
  church,
  manager,
  finance,
  admin,
  dev,
  go,
  logout,
}: R) {
  const groups = [
    {
      title: "Comunidade",
      items: [
        ["cells", "Células", Users],
        ["prayers", "Pedidos de oração", HandHeart],
      ],
    },
    {
      title: "Voluntariado",
      items: [
        ["ministries", "Servir", HeartHandshake],
        ["tasks", "Minhas atividades", ClipboardList],
      ],
    },
    {
      title: "Conta e preferências",
      items: [
        ["settings", "Meu perfil", UserRound],
        ["accessibility", "Acessibilidade", Type],
      ],
    },
    ...(manager || finance || dev
      ? [
          {
            title: "Cuidar da igreja",
            items: [
              ...(manager ? [["people", "Pessoas e cargos", Users]] : []),
              ...(finance ? [["finance", "Financeiro", Wallet]] : []),
              ...(admin
                ? [["settings", "Configurações da igreja", Settings]]
                : []),
              ...(dev
                ? [["settings", "DEV · Todas as igrejas", ShieldCheck]]
                : []),
            ],
          },
        ]
      : []),
  ];
  return (
    <div className="more-page">
      <button className="profile-link" onClick={() => go("settings")}>
        <Avatar
          name={profile.full_name}
          url={profile.avatar_url}
          className="profile-avatar"
        />
        <span>
          <strong>{profile.full_name}</strong>
          <small>{church?.name}</small>
        </span>
        <ChevronRight />
      </button>
      {groups.map((g) => (
        <section className="menu-group" key={g.title}>
          <h2>{g.title}</h2>
          {g.items.map(([p, label, Icon]: any) => (
            <button className="menu-row" key={label} onClick={() => go(p)}>
              <Icon size={23} />
              <span>{label}</span>
              <ChevronRight size={18} />
            </button>
          ))}
        </section>
      ))}
      <button className="menu-row help-link" onClick={() => go("help")}>
        <span>Precisa de ajuda?</span>
        <ChevronRight size={18} />
      </button>
      <button className="menu-row logout-link" onClick={logout}>
        <LogOut size={22} />
        <span>Sair da conta</span>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
export function Feed({
  announcements,
  ministries = [],
  church,
  manager,
  actions,
  add,
  compact = false,
  profile,
  reactions = [],
  comments = [],
  onReact,
  onComment,
  onDeleteComment,
}: R) {
  const [share, setShare] = useState<R | null>(null);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const counts = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    for (const r of reactions) {
      const post = (map[r.announcement_id] ||= {});
      post[r.kind] = (post[r.kind] || 0) + 1;
    }
    return map;
  }, [reactions]);
  const mine = useMemo(() => {
    const map: Record<string, string> = {};
    for (const r of reactions)
      if (r.user_id === profile?.id) map[r.announcement_id] = r.kind;
    return map;
  }, [reactions, profile?.id]);
  const byPost = useMemo(() => {
    const map: Record<string, R[]> = {};
    for (const c of comments) (map[c.announcement_id] ||= []).push(c);
    for (const key in map)
      map[key].sort((a, b) =>
        String(a.created_at).localeCompare(String(b.created_at)),
      );
    return map;
  }, [comments]);
  const list = [...announcements]
    .sort(
      (x: R, y: R) =>
        new Date(y.created_at).getTime() - new Date(x.created_at).getTime(),
    )
    .slice(0, compact ? 2 : undefined);
  return (
    <section className={"community-feed" + (compact ? " compact" : "")}>
      {!compact && manager && (
        <button
          className="composer-prompt"
          onClick={add}
          aria-label="Publicar aviso"
        >
          <Avatar
            name={profile?.full_name}
            url={profile?.avatar_url}
            className="composer-prompt-avatar"
          />
          <span className="composer-prompt-text">
            Compartilhe um aviso com a igreja…
          </span>
          <span className="composer-prompt-action">
            <Send size={15} /> Publicar
          </span>
        </button>
      )}
      {!list.length ? (
        <p className="quiet-empty">Os avisos da sua igreja aparecerão aqui.</p>
      ) : (
        <div className="feed-posts">
          {list.map((a: R) => {
            const images: R[] = Array.isArray(a.images)
              ? a.images.filter((i: R) => i?.path)
              : [];
            const ministry = ministries.find((m: R) => m.id === a.ministry_id);
            const author = a.author_name || church?.name || "Igreja";
            const postComments = byPost[a.id] || [];
            const postCounts = counts[a.id] || {};
            const total = Object.values(postCounts).reduce(
              (sum, n) => sum + n,
              0,
            );
            return (
              <article className="feed-post" key={a.id} id={"post-" + a.id}>
                <header className="post-author">
                  <Avatar
                    name={author}
                    url={a.author_avatar_url}
                    className="post-avatar"
                  />
                  <div className="post-who">
                    <strong>{author}</strong>
                    <small className="post-sub">
                      {ministry && (
                        <span
                          className="collab-chip"
                          title="Publicado com este ministério"
                        >
                          <HeartHandshake size={13} />
                          {ministry.name}
                        </span>
                      )}
                      <span>{timeAgo(a.created_at)}</span>
                    </small>
                  </div>
                </header>
                <PostImages images={images} title={a.title} />
                <div className="ig-actions">
                  <ReactionControl
                    mine={mine[a.id]}
                    total={total}
                    onPick={(kind) => onReact?.(a.id, kind)}
                  />
                  <button
                    type="button"
                    className={
                      "post-action" + (openComments === a.id ? " active" : "")
                    }
                    aria-label="Comentar"
                    aria-expanded={openComments === a.id}
                    onClick={() => setOpenComments(a.id)}
                  >
                    <MessageCircle size={22} />
                    <span className="action-label">Comentar</span>
                    {postComments.length > 0 && (
                      <b className="action-count">{postComments.length}</b>
                    )}
                  </button>
                  <button
                    type="button"
                    className="post-action"
                    aria-label="Compartilhar"
                    onClick={() => setShare(a)}
                  >
                    <Send size={21} />
                    <span className="action-label">Compartilhar</span>
                  </button>
                  {manager && (
                    <div className="post-manage">
                      {actions("announcements", a)}
                    </div>
                  )}
                </div>
                <div className="post-meta">
                  {total > 0 && (
                    <div className="ig-likes">
                      <ReactionSummary counts={postCounts} />
                    </div>
                  )}
                  <h3 className="post-title">{a.title}</h3>
                  <p className="rich-body post-caption">
                    {richBody(a.body).map((html, i) => (
                      <span key={i} dangerouslySetInnerHTML={{ __html: html }} />
                    ))}
                  </p>
                  {postComments.length > 0 && (
                    <div className="ig-comments-preview">
                      {postComments.length > 2 && (
                        <button
                          type="button"
                          className="ig-more-comments"
                          onClick={() => setOpenComments(a.id)}
                        >
                          Ver todos os {postComments.length} comentários
                        </button>
                      )}
                      {postComments.slice(-2).map((c: R) => (
                        <button
                          type="button"
                          className="ig-comment-line"
                          key={c.id}
                          onClick={() => setOpenComments(a.id)}
                        >
                          <strong>{c.author_name || "Membro"}</strong>{" "}
                          <span>{c.body}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {postComments.length === 0 && (
                    <button
                      type="button"
                      className="ig-add-comment"
                      onClick={() => setOpenComments(a.id)}
                    >
                      Adicionar comentário…
                    </button>
                  )}
                  <small className="ig-time">{when(a.created_at)}</small>
                </div>
                <Comments
                  open={openComments === a.id}
                  onClose={() => setOpenComments(null)}
                  announcementId={a.id}
                  title={a.title}
                  list={postComments}
                  profile={profile}
                  manager={manager}
                  onComment={onComment}
                  onDelete={onDeleteComment}
                />
              </article>
            );
          })}
        </div>
      )}
      {share && (
        <ShareSheet
          post={share}
          church={church}
          onClose={() => setShare(null)}
        />
      )}
    </section>
  );
}
export function HomeView({
  tasks = [],
  responses = [],
  profile,
  church,
  nextEvents,
  announcements,
  ministries,
  manager,
  go,
  actions,
  reactions = [],
  comments = [],
  onReact,
  onComment,
  onDeleteComment,
}: R) {
  const nextTask = tasks.find(
    (t: R) => t.assigned_to === profile.id && t.status !== "done",
  );
  const event = nextEvents[0],
    hour = new Date().getHours(),
    greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const shortcuts = [
    ["church", "Minha igreja", Church],
    ["ministries", "Quero servir", HeartHandshake],
    ["prayers", "Oração", HandHeart],
    ["events", "Encontros", CalendarDays],
  ];
  return (
    <div className="family-home">
      <div className="home-identity">
        <Church size={23} />
        <span>{church?.name || "Minha igreja"}</span>
      </div>
      <div className="home-greeting">
        <p>
          {greeting}, {profile.full_name.split(" ")[0]}{" "}
          <span aria-hidden="true">
            {hour < 18 ? <Sun size={20} /> : <Moon size={20} />}
          </span>
        </p>
        <h1>
          Você faz parte
          <br />
          desta família.
        </h1>
      </div>
      <section className="gathering">
        <img
          src={church?.cover_url || "/community-welcome.jpg"}
          alt="Famílias e voluntários se acolhendo em uma comunidade cristã"
          fetchPriority="high"
        />
        <div className="gathering-caption">
          <div>
            <h2>{event?.title || "Sua igreja, sua família"}</h2>
            <p>
              {event
                ? new Date(event.starts_at).toLocaleString("pt-BR", {
                    weekday: "long",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Um lugar para caminhar juntos."}
            </p>
          </div>
          <button onClick={() => go(event ? "event" : "church", event?.id)}>
            {event ? "Participar" : "Conhecer"}
            <ChevronRight size={19} />
          </button>
        </div>
      </section>
      {nextTask && (
        <button
          className="home-next-step"
          onClick={() =>
            go(nextTask.event_id ? "event" : "tasks", nextTask.event_id)
          }
        >
          <ClipboardList size={23} />
          <span>
            <strong>Seu próximo cuidado</strong>
            <small>{nextTask.title}</small>
          </span>
          <ChevronRight size={18} />
        </button>
      )}
      <button className="newcomer" onClick={() => go("church")}>
        <HeartHandshake />
        <span>
          <strong>Chegou agora?</strong>
          <small>Sinta-se em casa. Conheça sua igreja.</small>
        </span>
        <ChevronRight size={21} />
      </button>
      <div className="home-shortcuts">
        {shortcuts.map(([p, label, Icon]: any) => (
          <button key={p} onClick={() => go(p)}>
            <Icon size={30} strokeWidth={1.6} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="section-heading">
        <h2>Nossa comunidade</h2>
        <button className="text-btn" onClick={() => go("community")}>
          Ver tudo
          <ChevronRight size={17} />
        </button>
      </div>
      <Feed
        announcements={announcements}
        ministries={ministries}
        church={church}
        manager={manager}
        actions={actions}
        profile={profile}
        reactions={reactions}
        comments={comments}
        onReact={onReact}
        onComment={onComment}
        onDeleteComment={onDeleteComment}
        compact
      />
    </div>
  );
}
export function ChurchView({ church, go }: R) {
  return (
    <div className="church-view">
      <img
        className="church-cover"
        src={church?.cover_url || "/community-welcome.jpg"}
        alt="Acolhimento em comunidade"
      />
      {church?.logo_url && (
        <img
          className="church-logo"
          src={church.logo_url}
          alt={"Logo de " + church.name}
        />
      )}
      <h2>{church?.name}</h2>
      <p className="church-welcome">{church?.welcome}</p>
      {church?.pastor_name && (
        <div className="pastor-identity">
          {church?.pastor_photo_url ? (
            <img
              className="pastor-portrait"
              src={church.pastor_photo_url}
              alt={church.pastor_name || "Liderança pastoral"}
            />
          ) : (
            <HeartHandshake size={24} />
          )}
          <div>
            <small>Caminhe com sua liderança</small>
            <strong>{church.pastor_name}</strong>
          </div>
        </div>
      )}
      {(church?.address || church?.city) && (
        <p className="church-address">
          <MapPin size={20} />
          {[church?.address, church?.city].filter(Boolean).join(" · ")}
        </p>
      )}
      <button className="menu-row" onClick={() => go("events")}>
        <CalendarDays size={23} />
        <span>Encontros e celebrações</span>
        <ChevronRight size={18} />
      </button>
      <button className="menu-row" onClick={() => go("ministries")}>
        <HeartHandshake size={23} />
        <span>Conheça nossos ministérios</span>
        <ChevronRight size={18} />
      </button>
      <button className="menu-row" onClick={() => go("cells")}>
        <Users size={23} />
        <span>Encontre uma célula</span>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
