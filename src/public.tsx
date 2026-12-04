import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  HeartHandshake,
  Share,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { supabase as db } from "./supabase";
import { PostImages, reactionEmoji, richBody } from "./community";

type R = Record<string, any>;

function Mark() {
  return (
    <a className="public-brand" href="/">
      <svg viewBox="0 0 48 44" aria-hidden="true">
        <path
          fill="currentColor"
          d="M4 5c12 0 20 8 23 17 2-9 7-13 13-11l6-5-1 9-5 3c-2 13-13 23-27 19-5-1-9-4-11-8 6 1 11 0 15-2C8 23 4 15 4 5Z"
        />
        <circle cx="38" cy="14" r="1.2" fill="#071b46" />
      </svg>
      <span>
        GraçaSync
        <small>Igreja em movimento</small>
      </span>
    </a>
  );
}

function reactionList(summary: R) {
  return Object.entries(summary || {}).filter(([, n]) => Number(n) > 0);
}

export function PublicPost({ id }: { id: string }) {
  const [post, setPost] = useState<R | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");

  useEffect(() => {
    let alive = true;
    db.rpc("get_public_announcement", { p_id: id }).then(({ data, error }) => {
      if (!alive) return;
      const row = Array.isArray(data) ? data[0] : data;
      if (error || !row) {
        setState("missing");
        return;
      }
      setPost(row);
      setState("ok");
      document.title = `${row.title} · ${row.church_name}`;
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const reactions = reactionList(post?.reaction_summary || {});

  return (
    <div className="public-page">
      <header className="public-top">
        <Mark />
        <a className="button-link" href="/">
          Abrir o app <ArrowRight size={16} />
        </a>
      </header>

      {state === "loading" && (
        <main className="public-shell">
          <div className="public-loading">
            <span className="loading-dot" /> Carregando aviso…
          </div>
        </main>
      )}

      {state === "missing" && (
        <main className="public-shell">
          <div className="public-card public-missing">
            <HeartHandshake size={34} />
            <h1>Este aviso não está mais disponível.</h1>
            <p>
              Ele pode ter sido removido pela igreja. Conheça o GraçaSync e
              acompanhe os avisos da sua comunidade.
            </p>
            <a className="button-link primary" href="/baixar">
              <Download size={17} /> Baixar o app
            </a>
          </div>
        </main>
      )}

      {state === "ok" && post && (
        <main className="public-shell">
          <p className="public-eyebrow">
            <Sparkles size={15} /> Compartilhado com você
          </p>

          <article className="public-card">
            <div className="post-author">
              <span className="avatar" aria-hidden="true">
                {(post.author_name || "I").charAt(0).toUpperCase()}
              </span>
              <div>
                <strong>{post.author_name}</strong>
                <small>
                  {new Date(post.created_at).toLocaleDateString("pt-BR", {
                    day: "numeric",
                    month: "long",
                  })}
                </small>
              </div>
              {post.ministry_name && (
                <span className="collab-chip">
                  <HeartHandshake size={14} />
                  {post.ministry_name}
                </span>
              )}
            </div>

            <h1 className="public-title">{post.title}</h1>
            <PostImages images={post.images || []} title={post.title} />
            <p className="rich-body">
              {richBody(post.body).map((html, i) => (
                <span key={i} dangerouslySetInnerHTML={{ __html: html }} />
              ))}
            </p>

            {(reactions.length > 0 || Number(post.comment_count) > 0) && (
              <div className="public-stats">
                {reactions.length > 0 && (
                  <span className="reaction-summary">
                    {reactions.map(([kind, n]) => (
                      <span key={kind}>
                        <span aria-hidden="true">{reactionEmoji(kind)}</span>{" "}
                        {String(n)}
                      </span>
                    ))}
                  </span>
                )}
                {Number(post.comment_count) > 0 && (
                  <span>
                    {post.comment_count}{" "}
                    {Number(post.comment_count) === 1
                      ? "comentário"
                      : "comentários"}
                  </span>
                )}
              </div>
            )}

            <div className="public-church">
              <span className="avatar" aria-hidden="true">
                {(post.church_name || "I").charAt(0).toUpperCase()}
              </span>
              <div>
                <small>Publicado por</small>
                <strong>{post.church_name}</strong>
                {post.church_city && <small>{post.church_city}</small>}
              </div>
            </div>
          </article>

          <section className="public-invite">
            <div className="public-invite-copy">
              <span className="eyebrow">GRAÇASYNC</span>
              <h2>Avisos, encontros e voluntariado da sua igreja.</h2>
              <p>
                Instale o app e acompanhe tudo da sua comunidade — inclusive os
                avisos que você recebe por aqui.
              </p>
            </div>
            <div className="public-invite-actions">
              <a className="button-link primary" href="/baixar">
                <Download size={18} /> Baixar o app
              </a>
              <a className="button-link" href="/">
                Já uso o GraçaSync
              </a>
            </div>
          </section>
        </main>
      )}

      <footer className="public-foot">
        <span>GraçaSync · Sua igreja mais próxima</span>
        <a href="/baixar">Instalar o app</a>
      </footer>
    </div>
  );
}

export function DownloadPage() {
  const [prompt, setPrompt] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as any).standalone === true;
    setInstalled(standalone);
    setIos(
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    );
    const capture = (e: Event) => {
      e.preventDefault();
      setPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", capture);
    const onInstalled = () => setInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    document.title = "Baixar o GraçaSync";
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice?.outcome === "accepted") setInstalled(true);
    setPrompt(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + "/baixar");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copie o endereço:", window.location.origin + "/baixar");
    }
  };

  return (
    <div className="download-page">
      <header className="public-top">
        <Mark />
        <a className="button-link" href="/">
          Entrar <ArrowRight size={16} />
        </a>
      </header>

      <main className="download-shell">
        <section className="download-hero">
          <span className="eyebrow">SEU APP DE COMUNIDADE</span>
          <h1>Leve a GraçaSync no bolso.</h1>
          <p>
            Avisos, encontros, pedidos de oração e voluntariado da sua igreja —
            sempre à mão. Instale em segundos, sem loja de aplicativos.
          </p>

          <div className="download-actions">
            {installed ? (
              <a className="button-link primary" href="/">
                <Check size={18} /> Abrir o app
              </a>
            ) : prompt ? (
              <button className="button-link primary" onClick={install}>
                <Download size={18} /> Instalar aplicativo
              </button>
            ) : (
              <a className="button-link primary" href="/">
                <Smartphone size={18} /> Usar no navegador
              </a>
            )}
            <button className="button-link" onClick={copy}>
              {copied ? <Check size={17} /> : <Copy size={17} />}
              {copied ? "Link copiado" : "Copiar link"}
            </button>
          </div>

          {installed && (
            <p className="download-note">
              <Check size={16} /> O app já está instalado neste dispositivo.
            </p>
          )}
        </section>

        <section className="download-steps">
          <h2>Como instalar</h2>
          <div className="download-grid">
            <article>
              <span className="download-badge">iPhone / iPad</span>
              <ol>
                <li>Abra este site no Safari.</li>
                <li>
                  Toque em <Share size={14} aria-label="Compartilhar" /> na barra
                  do navegador.
                </li>
                <li>Escolha “Adicionar à Tela de Início”.</li>
                <li>Confirme em “Adicionar”.</li>
              </ol>
            </article>
            <article>
              <span className="download-badge">Android</span>
              <ol>
                <li>Abra este site no Chrome.</li>
                <li>Toque no menu ⋮ no canto superior.</li>
                <li>Escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.</li>
                <li>Confirme em “Instalar”.</li>
              </ol>
            </article>
            <article>
              <span className="download-badge">Computador</span>
              <ol>
                <li>Abra este site no Chrome ou Edge.</li>
                <li>Clique no ícone de instalação na barra de endereço.</li>
                <li>Confirme em “Instalar”.</li>
                <li>O app abre em uma janela própria.</li>
              </ol>
            </article>
          </div>
          {ios && !installed && (
            <p className="download-note">
              <Smartphone size={16} /> No iPhone, a instalação é feita pelo
              Safari — o menu “Adicionar à Tela de Início”.
            </p>
          )}
        </section>

        <section className="download-features">
          <div>
            <h3>Avisos da igreja</h3>
            <p>Fotos, recados e novidades em um feed leve e bonito.</p>
          </div>
          <div>
            <h3>Encontros e voluntariado</h3>
            <p>Confirme presença e organize seu serviço em poucos toques.</p>
          </div>
          <div>
            <h3>Perto de você</h3>
            <p>Células, pedidos de oração e a vida da comunidade.</p>
          </div>
        </section>
      </main>

      <footer className="public-foot">
        <span>GraçaSync · Sua igreja mais próxima</span>
        <a href="/">Abrir o app</a>
      </footer>
    </div>
  );
}
