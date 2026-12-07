import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ImagePlus,
  MapPin,
  Sparkles,
  Trash2,
} from "lucide-react";
import { prepareBanner16x9, prepareSquareBanner } from "./images";
import { supabase as db } from "./supabase";

type EventWizardProps = {
  churchId: string;
  churchName?: string | null;
  churchAddress?: string | null;
  onClose: () => void;
  onCreated: () => Promise<void>;
  onError: (msg: string) => void;
};

const QUICK_TITLES = [
  "Culto de Celebração",
  "Encontro de Jovens",
  "Vigília de Oração",
  "Café de Boas-vindas",
  "Conferência",
];

function nextWeekdayIso(targetDay: number, hour: number): string {
  const now = new Date();
  const diff = (targetDay - now.getDay() + 7) % 7 || 7;
  const d = new Date(now);
  d.setDate(now.getDate() + diff);
  d.setHours(hour, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventWizard({
  churchId,
  churchName,
  churchAddress,
  onClose,
  onCreated,
  onError,
}: EventWizardProps) {
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [location, setLocation] = useState("");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string>("");
  const [bannerMeta, setBannerMeta] = useState<string>("");
  const [banner16x9File, setBanner16x9File] = useState<File | null>(null);
  const [banner16x9Preview, setBanner16x9Preview] = useState<string>("");
  const [banner16x9Meta, setBanner16x9Meta] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const file16x9Ref = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
      if (banner16x9Preview) URL.revokeObjectURL(banner16x9Preview);
    };
  }, [bannerPreview, banner16x9Preview]);

  const steps = [
    { label: "O Convite", hint: "Qual é o nome deste encontro?" },
    { label: "Quando e Onde", hint: "Quando a igreja se reúne?" },
    { label: "Arte 1:1", hint: "Escolha a imagem quadrada do encontro" },
    { label: "Publicar", hint: "Tudo pronto para convidar a igreja" },
  ];

  const canNext =
    (step === 0 && title.trim().length > 0) ||
    (step === 1 && startsAt.trim().length > 0) ||
    step === 2 ||
    step === 3;

  async function handlePickBanner(file: File | undefined) {
    if (!file) return;
    try {
      const prepared = await prepareSquareBanner(file);
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
      const url = URL.createObjectURL(prepared.blob);
      setBannerFile(file);
      setBannerPreview(url);
      const kb = Math.max(1, Math.round(prepared.blob.size / 1024));
      setBannerMeta(`${prepared.width}×${prepared.height} · WebP · ${kb} KB`);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Erro ao processar imagem.");
    }
  }

  async function handlePickBanner16x9(file: File | undefined) {
    if (!file) return;
    try {
      const prepared = await prepareBanner16x9(file);
      if (banner16x9Preview) URL.revokeObjectURL(banner16x9Preview);
      const url = URL.createObjectURL(prepared.blob);
      setBanner16x9File(file);
      setBanner16x9Preview(url);
      const kb = Math.max(1, Math.round(prepared.blob.size / 1024));
      setBanner16x9Meta(`${prepared.width}×${prepared.height} · WebP · ${kb} KB`);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Erro ao processar imagem 16:9.");
    }
  }

  async function handlePublish() {
    if (busy) return;
    setBusy(true);
    try {
      let bannerUrl: string | null = null;
      if (bannerFile) {
        const prepared = await prepareSquareBanner(bannerFile);
        const path = `${churchId}/events/${crypto.randomUUID()}.${prepared.ext}`;
        const up = await db.storage
          .from("church-branding")
          .upload(path, prepared.blob, {
            contentType: prepared.type,
            upsert: false,
          });
        if (up.error) throw up.error;
        bannerUrl = db.storage.from("church-branding").getPublicUrl(path).data
          .publicUrl;
      }

      let banner16x9Url: string | null = null;
      if (banner16x9File) {
        const prepared = await prepareBanner16x9(banner16x9File);
        const path = `${churchId}/events/${crypto.randomUUID()}-16x9.${prepared.ext}`;
        const up = await db.storage
          .from("church-branding")
          .upload(path, prepared.blob, {
            contentType: prepared.type,
            upsert: false,
          });
        if (up.error) throw up.error;
        banner16x9Url = db.storage.from("church-branding").getPublicUrl(path)
          .data.publicUrl;
      }

      const ins = await db.from("events").insert({
        church_id: churchId,
        title: title.trim(),
        description: description.trim() || null,
        starts_at: new Date(startsAt).toISOString(),
        location: location.trim() || null,
        banner_url: bannerUrl,
        banner_16_9_url: banner16x9Url,
      });
      if (ins.error) throw ins.error;

      await onCreated();
      onClose();
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : "Não foi possível publicar o encontro.",
      );
    } finally {
      setBusy(false);
    }
  }

  const formattedDate = startsAt
    ? new Date(startsAt).toLocaleString("pt-BR", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Data e horário a definir";

  return (
    <section className="studio-page" aria-label="Criar novo encontro">
      <div className="studio-topbar">
        <button
          type="button"
          className="text-btn"
          onClick={onClose}
          disabled={busy}
        >
          <ArrowLeft size={18} />
          Voltar para Encontros
        </button>
        <div className="studio-dots" aria-label="Progresso">
          {steps.map((s, i) => (
            <button
              key={s.label}
              type="button"
              className={`studio-dot ${i === step ? "active" : i < step ? "done" : ""}`}
              onClick={() => {
                if (i < step) setStep(i);
              }}
              aria-label={`Etapa ${i + 1}: ${s.label}`}
            >
              <span>{i + 1}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="studio-layout">
        <aside className="studio-preview-col" aria-label="Prévia do convite">
          <div className="studio-preview-sticky">
            <span className="studio-preview-tag">
              {churchName || "Sua Igreja"} · Prévia ao vivo
            </span>
            <article className="encontro-card preview">
              <div className="encontro-banner">
                {bannerPreview ? (
                  <img src={bannerPreview} alt={title || "Encontro"} />
                ) : (
                  <div className="encontro-banner-fallback">
                    <CalendarDays size={32} />
                    <span>{title || "Novo Encontro"}</span>
                  </div>
                )}
                <span className="encontro-badge">ENCONTRO</span>
              </div>
              <div className="encontro-body">
                <h3>{title || "Nome do encontro"}</h3>
                {description && (
                  <p className="prewrap encontro-desc">{description}</p>
                )}
                <div className="encontro-meta">
                  <span>
                    <CalendarDays size={16} />
                    {formattedDate}
                  </span>
                  {location && (
                    <span>
                      <MapPin size={16} />
                      {location}
                    </span>
                  )}
                </div>
              </div>
            </article>
          </div>
        </aside>

        <div className="studio-form-col">
          <header className="studio-header">
            <span className="studio-kicker">
              {steps[step].label} · {step + 1}/{steps.length}
            </span>
            <h1>{steps[step].hint}</h1>
          </header>

          <div className="studio-stage" key={step}>
            {step === 0 && (
              <div className="wizard-stage">
                <label className="wizard-label" htmlFor="ew-title">
                  Nome do encontro
                </label>
                <input
                  id="ew-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Culto de Celebração"
                  autoFocus
                />
                <div className="wizard-chips">
                  {QUICK_TITLES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`wizard-chip ${title === item ? "active" : ""}`}
                      onClick={() => setTitle(item)}
                    >
                      <Sparkles size={14} />
                      {item}
                    </button>
                  ))}
                </div>

                <label className="wizard-label" htmlFor="ew-desc">
                  Convite e detalhes (opcional)
                </label>
                <textarea
                  id="ew-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Conte o que Deus está preparando para este momento..."
                />
              </div>
            )}

            {step === 1 && (
              <div className="wizard-stage">
                <label className="wizard-label" htmlFor="ew-date">
                  Data e horário
                </label>
                <input
                  id="ew-date"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
                <div className="wizard-chips">
                  <button
                    type="button"
                    className="wizard-chip"
                    onClick={() => setStartsAt(nextWeekdayIso(0, 19))}
                  >
                    <CalendarDays size={14} />
                    Próximo Domingo · 19h
                  </button>
                  <button
                    type="button"
                    className="wizard-chip"
                    onClick={() => setStartsAt(nextWeekdayIso(6, 19))}
                  >
                    <CalendarDays size={14} />
                    Próximo Sábado · 19h
                  </button>
                </div>

                <label className="wizard-label" htmlFor="ew-loc">
                  Local do encontro
                </label>
                <input
                  id="ew-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex.: Templo Principal"
                />
                {churchAddress && (
                  <div className="wizard-chips">
                    <button
                      type="button"
                      className="wizard-chip"
                      onClick={() => setLocation(churchAddress)}
                    >
                      <MapPin size={14} />
                      Usar endereço da igreja
                    </button>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="wizard-stage">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => handlePickBanner(e.target.files?.[0])}
                />
                <input
                  ref={file16x9Ref}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => handlePickBanner16x9(e.target.files?.[0])}
                />

                <span className="wizard-label">Banner 1:1 (Card do encontro)</span>
                {bannerPreview ? (
                  <div className="wizard-banner-actions">
                    <span className="wizard-banner-meta">{bannerMeta}</span>
                    <div className="wizard-banner-btns">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => fileRef.current?.click()}
                      >
                        Trocar 1:1
                      </button>
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          setBannerFile(null);
                          setBannerPreview("");
                          setBannerMeta("");
                        }}
                      >
                        <Trash2 size={16} />
                        Remover
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="wizard-dropzone"
                    onClick={() => fileRef.current?.click()}
                  >
                    <span className="wizard-dropzone-icon">
                      <ImagePlus size={28} />
                    </span>
                    <strong>Escolher banner 1:1</strong>
                    <span>
                      Recorte quadrado e compressão WebP automáticos para
                      carregar rápido no celular.
                    </span>
                  </button>
                )}

                <span className="wizard-label" style={{ marginTop: 8 }}>
                  Banner 16:9 (Capa widescreen · opcional)
                </span>
                {banner16x9Preview ? (
                  <div className="wizard-banner-preview">
                    <div className="encontro-banner-16x9">
                      <img src={banner16x9Preview} alt="Prévia 16:9" />
                    </div>
                    <div className="wizard-banner-actions">
                      <span className="wizard-banner-meta">{banner16x9Meta}</span>
                      <div className="wizard-banner-btns">
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => file16x9Ref.current?.click()}
                        >
                          Trocar 16:9
                        </button>
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => {
                            setBanner16x9File(null);
                            setBanner16x9Preview("");
                            setBanner16x9Meta("");
                          }}
                        >
                          <Trash2 size={16} />
                          Remover
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="wizard-dropzone wizard-dropzone-wide"
                    onClick={() => file16x9Ref.current?.click()}
                  >
                    <span className="wizard-dropzone-icon">
                      <ImagePlus size={24} />
                    </span>
                    <strong>Escolher banner 16:9</strong>
                    <span>Formato horizontal (1280×720 WebP) para capa.</span>
                  </button>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="studio-ready">
                <p>
                  Confira a prévia do convite. Ao publicar, o encontro já fica
                  disponível na aba <strong>Encontros</strong> para toda a
                  igreja confirmar presença.
                </p>
              </div>
            )}
          </div>

          <footer className="studio-actions">
            {step > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => setStep((s) => s - 1)}
                disabled={busy}
              >
                <ArrowLeft size={18} />
                Voltar
              </button>
            )}

            {step < steps.length - 1 ? (
              <button
                type="button"
                disabled={!canNext}
                onClick={() => setStep((s) => s + 1)}
              >
                {step === 2 && !bannerPreview ? "Pular banner" : "Continuar"}
                <ArrowRight size={18} />
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={handlePublish}>
                <Check size={18} />
                {busy ? "Publicando..." : "Publicar encontro"}
              </button>
            )}
          </footer>
        </div>
      </div>
    </section>
  );
}
