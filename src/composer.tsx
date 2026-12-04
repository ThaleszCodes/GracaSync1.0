import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bold,
  Italic,
  Link2,
  ImagePlus,
  HeartHandshake,
  Send,
  X,
} from "lucide-react";
import { supabase as db } from "./supabase";
import { prepareImage } from "./images";
import { publicImageUrl } from "./community";

type R = Record<string, any>;
type Fresh = { file: File; url: string };

export function Composer({
  row,
  profile,
  church,
  ministries = [],
  cid,
  busy,
  error,
  close,
  save,
  setError,
}: R) {
  const [title, setTitle] = useState(row?.title || "");
  const [body, setBody] = useState(row?.body || "");
  const [ministryId, setMinistryId] = useState(row?.ministry_id || "");
  const [kept, setKept] = useState<R[]>(
    Array.isArray(row?.images) ? row.images.filter((i: R) => i?.path) : [],
  );
  const [fresh, setFresh] = useState<Fresh[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const freshRef = useRef<Fresh[]>([]);
  freshRef.current = fresh;
  const total = kept.length + fresh.length;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    document.body.style.overflow = "hidden";
    dialog.current?.showModal();
    return () => {
      document.body.style.overflow = "";
      freshRef.current.forEach((f) => URL.revokeObjectURL(f.url));
      previous?.focus();
    };
  }, []);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 340) + "px";
  }, [body]);

  const addFiles = (files: FileList | File[]) => {
    const room = 6 - kept.length - fresh.length;
    const picks = Array.from(files).slice(0, Math.max(0, room));
    if (!picks.length) return;
    setFresh((cur) => [
      ...cur,
      ...picks.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  };

  const wrap = (before: string, after = before) => {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart,
      end = el.selectionEnd,
      selected = body.slice(start, end) || "texto";
    setBody(body.slice(0, start) + before + selected + after + body.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + before.length,
        start + before.length + selected.length,
      );
    });
  };

  const insertLink = () => {
    const el = area.current;
    if (!el) return;
    const start = el.selectionStart,
      end = el.selectionEnd,
      selected = body.slice(start, end);
    if (/^https?:\/\//.test(selected)) return;
    const text = selected || "https://";
    setBody(body.slice(0, start) + text + body.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      const at = start + text.length;
      el.setSelectionRange(at, at);
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (preparing || busy) return;
    const cleanTitle = title.trim(),
      cleanBody = body.trim();
    if (cleanTitle.length < 2) {
      setError("Dê um título com pelo menos 2 letras.");
      return;
    }
    if (!cleanBody) {
      setError("Escreva a mensagem do aviso.");
      return;
    }
    const payload: R = {
      title: cleanTitle,
      body: cleanBody,
      ministry_id: ministryId || null,
      images: [...kept],
    };
    if (fresh.length) {
      setPreparing(true);
      try {
        for (const [i, pick] of fresh.entries()) {
          const prep = await prepareImage(pick.file);
          const base = `${cid}/announcements/${crypto.randomUUID()}-${i}`;
          const put = async (path: string, blob: Blob) => {
            const r = await db.storage.from("church-branding").upload(path, blob, {
              contentType: blob.type,
              upsert: false,
            });
            if (r.error) throw r.error;
          };
          await put(`${base}.${prep.main.ext}`, prep.main.blob);
          await put(`${base}-t.${prep.thumb.ext}`, prep.thumb.blob);
          payload.images.push({
            path: `${base}.${prep.main.ext}`,
            thumb: `${base}-t.${prep.thumb.ext}`,
            w: prep.main.width,
            h: prep.main.height,
          });
        }
      } catch (uploadError: any) {
        setError(
          uploadError?.message ||
            "Não foi possível enviar as fotos. Tente novamente.",
        );
        setPreparing(false);
        return;
      }
      setPreparing(false);
    }
    save(payload);
  };

  return (
    <dialog
      ref={dialog}
      className="editor composer"
      aria-labelledby="composer-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy && !preparing) close();
      }}
    >
      <form className="composer-form" onSubmit={submit}>
        <header className="composer-head">
          <span className="avatar composer-avatar" aria-hidden="true">
            {(profile?.full_name || "G").charAt(0).toUpperCase()}
          </span>
          <div className="composer-who">
            <strong>{profile?.full_name || "Você"}</strong>
            <small>
              {row?.id
                ? "Editando um aviso"
                : church?.name
                  ? `Publicando em ${church.name}`
                  : "Novo aviso"}
            </small>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Fechar"
            disabled={busy || preparing}
            onClick={close}
          >
            <X size={20} />
          </button>
        </header>

        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}

        <div className="composer-body">
          <input
            className="composer-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            placeholder="Dê um título ao seu aviso"
            aria-label="Título do aviso"
            id="composer-title"
          />

          <div className="composer-editor">
            <textarea
              ref={area}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={10000}
              placeholder="O que você quer compartilhar com a igreja?"
              aria-label="Mensagem do aviso"
            />
            <div className="composer-tools">
              <button
                type="button"
                onClick={() => wrap("**")}
                title="Negrito"
                aria-label="Negrito"
              >
                <Bold size={17} />
              </button>
              <button
                type="button"
                onClick={() => wrap("*")}
                title="Itálico"
                aria-label="Itálico"
              >
                <Italic size={17} />
              </button>
              <button
                type="button"
                onClick={insertLink}
                title="Inserir link"
                aria-label="Inserir link"
              >
                <Link2 size={17} />
              </button>
              <span className="composer-count">{body.length}/10000</span>
            </div>
          </div>

          <div className="composer-gallery">
            {kept.map((img, i) => (
              <figure className="composer-photo" key={img.path}>
                <img src={publicImageUrl(img.path)} alt="" />
                <button
                  type="button"
                  className="thumb-remove"
                  aria-label="Remover foto"
                  onClick={() => setKept(kept.filter((_, j) => j !== i))}
                >
                  <X size={13} />
                </button>
              </figure>
            ))}
            {fresh.map((pick, i) => (
              <figure className="composer-photo" key={pick.url}>
                <img src={pick.url} alt="" />
                <button
                  type="button"
                  className="thumb-remove"
                  aria-label="Remover foto"
                  onClick={() => {
                    URL.revokeObjectURL(pick.url);
                    setFresh(fresh.filter((_, j) => j !== i));
                  }}
                >
                  <X size={13} />
                </button>
              </figure>
            ))}
            {total < 6 && (
              <label
                className={"composer-add" + (dragging ? " dragging" : "")}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  addFiles(e.dataTransfer.files);
                }}
              >
                <ImagePlus size={24} />
                <strong>Adicionar fotos</strong>
                <small>Até 6 · JPG, PNG ou WebP</small>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  hidden
                  onChange={(e) => {
                    addFiles(e.target.files || []);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
            )}
          </div>
          {total > 0 && (
            <p className="composer-hint">
              As fotos mantêm o formato original e são comprimidas para o feed
              ficar leve.
            </p>
          )}

          <div className="composer-ministry">
            <span className="composer-label">
              <HeartHandshake size={16} /> Publicar com
            </span>
            <div className="ministry-chips">
              <button
                type="button"
                className={!ministryId ? "selected" : ""}
                onClick={() => setMinistryId("")}
              >
                Só eu
              </button>
              {ministries.map((m: R) => (
                <button
                  key={m.id}
                  type="button"
                  className={ministryId === m.id ? "selected" : ""}
                  onClick={() => setMinistryId(m.id)}
                >
                  {m.name}
                </button>
              ))}
            </div>
            <small className="composer-hint">
              Escolhendo um ministério, o aviso aparece como publicação em
              collab.
            </small>
          </div>
        </div>

        <footer className="composer-foot">
          <button
            type="button"
            className="secondary"
            disabled={busy || preparing}
            onClick={close}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="publish-btn"
            disabled={busy || preparing || !title.trim() || !body.trim()}
          >
            <Send size={17} />
            {preparing
              ? "Preparando fotos…"
              : busy
                ? "Publicando…"
                : row?.id
                  ? "Salvar alterações"
                  : "Publicar aviso"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
