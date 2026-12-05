import { test, expect, Page } from "@playwright/test";
const uid = "10000000-0000-4000-8000-000000000001",
  cid = "20000000-0000-4000-8000-000000000001";
async function setup(page: Page, role = "member", phone = "") {
  const user = {
    id: uid,
    aud: "authenticated",
    role: "authenticated",
    email: "fixture@example.invalid",
    app_metadata: { provider: "email" },
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
  const token =
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    ) +
    "." +
    Buffer.from(
      JSON.stringify({
        sub: uid,
        exp: Math.floor(Date.now() / 1000) + 3600,
        role: "authenticated",
      }),
    ).toString("base64url") +
    ".test";
  await page.addInitScript(
    ({ user, token }) =>
      localStorage.setItem(
        "sb-oywdpselqqzvfqmwnfxv-auth-token",
        JSON.stringify({
          access_token: token,
          refresh_token: "fixture",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          expires_in: 3600,
          token_type: "bearer",
          user,
        }),
      ),
    { user, token },
  );
  const state: any = {
    responses: [],
    reactions: [],
    comments: [],
    tasks: [
      {
        id: "t1",
        church_id: cid,
        event_id: "e1",
        assigned_to: uid,
        title: "Preparar recepção",
        description: "Chegue 20 minutos antes.",
        due_date: "2030-01-06",
        status: "pending",
        created_at: "2026-01-01T12:00:00Z",
      },
    ],
  };
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.route("https://oywdpselqqzvfqmwnfxv.supabase.co/**", async (r) => {
    const path = new URL(r.request().url()).pathname,
      table = path.split("/").at(-1);
    if (path.startsWith("/storage/")) {
      const png =
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
      return r.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(png, "base64"),
      });
    }
    const fixtures: any = {
      event_responses: state.responses,
      announcement_reactions: state.reactions,
      announcement_comments: state.comments,
      tasks: state.tasks,
      profiles: [
        {
          id: uid,
          church_id: cid,
          full_name: "Thales Alves",
          member_type: "membro",
          role,
          ministry_id: null,
          avatar_url: `https://oywdpselqqzvfqmwnfxv.supabase.co/storage/v1/object/public/church-branding/avatars/${uid}/perfil.webp`,
        },
      ],
      churches: [
        {
          id: cid,
          name: "Comunidade da Graça",
          welcome: "Um lugar para caminhar juntos.",
          city: "Pelotas",
          address: "Rua da Comunidade, 10",
          invite_code: "EXEMPLO",
          pastor_whatsapp: phone,
          pastor_name: "Pastores da comunidade",
        },
      ],
      events: [
        {
          id: "e1",
          church_id: cid,
          title: "Domingo em família",
          description: "Esperamos por você.",
          starts_at: "2030-01-06T19:00:00-03:00",
          location: "Na igreja",
          created_at: "2026-01-01T12:00:00Z",
        },
      ],
      announcements: [
        {
          id: "n1",
          title: "Há um lugar para você",
          body: "Esperamos você e sua família neste domingo. 💙",
          created_at: "2026-01-01T12:00:00Z",
        },
        {
          id: "n2",
          title: "Culto de louvor",
          body: "Venha **celebrar** conosco. Detalhes em https://example.com",
          author_name: "Pastor Thiago",
          author_avatar_url: `https://oywdpselqqzvfqmwnfxv.supabase.co/storage/v1/object/public/church-branding/avatars/${uid}/pastor.webp`,
          ministry_id: "m1",
          images: [
            {
              path: `${cid}/announcements/a.webp`,
              w: 1600,
              h: 900,
            },
          ],
          created_at: "2026-01-02T12:00:00Z",
        },
      ],
      ministries: [
        {
          id: "m1",
          name: "Obreiros",
          description: "Acolher nossa comunidade.",
        },
      ],
      finance_entries: [
        {
          id: "f1",
          description: "Oferta",
          kind: "income",
          amount: 150,
          category: "Ofertas",
          entry_date: new Date().toISOString().slice(0, 10),
        },
      ],
    };
    if (table === "event_responses" && r.request().method() === "POST") {
      state.responses.push(r.request().postDataJSON());
      return r.fulfill({ status: 201, json: [] });
    }
    if (table === "event_responses" && r.request().method() === "DELETE") {
      state.responses = [];
      return r.fulfill({ status: 204 });
    }
    if (table === "announcement_reactions") {
      const method = r.request().method();
      if (method === "POST") {
        const body = r.request().postDataJSON();
        state.reactions.push({
          ...body,
          user_id: uid,
          created_at: new Date().toISOString(),
        });
        return r.fulfill({ status: 201, json: [] });
      }
      if (method === "PATCH") {
        const body = r.request().postDataJSON();
        state.reactions = state.reactions.map((x: any) => ({
          ...x,
          kind: body.kind,
        }));
        return r.fulfill({ status: 204 });
      }
      if (method === "DELETE") {
        state.reactions = [];
        return r.fulfill({ status: 204 });
      }
    }
    if (table === "announcement_comments") {
      const method = r.request().method();
      if (method === "POST") {
        state.comments.push({
          ...r.request().postDataJSON(),
          id: "c" + (state.comments.length + 1),
          created_at: new Date().toISOString(),
        });
        return r.fulfill({ status: 201, json: [] });
      }
      if (method === "DELETE") {
        const raw = new URL(r.request().url()).searchParams.get("id") || "";
        const id = raw.replace(/^eq\./, "");
        state.comments = state.comments.filter((c: any) => c.id !== id);
        return r.fulfill({ status: 204 });
      }
    }
    if (table === "get_public_announcement")
      return r.fulfill({
        json: [
          {
            id: "n2",
            title: "Culto de louvor",
            body: "Venha **celebrar** conosco.",
            images: [
              {
                path: `${cid}/announcements/a.webp`,
                w: 1600,
                h: 900,
              },
            ],
            author_name: "Pastor Thiago",
            created_at: "2026-01-02T12:00:00Z",
            ministry_name: "Obreiros",
            church_name: "Comunidade da Graça",
            church_city: "Pelotas",
            reaction_summary: { love: 3 },
            comment_count: 2,
          },
        ],
      });
    if (table === "complete_task") {
      state.tasks[0].status =
        state.tasks[0].status === "done" ? "pending" : "done";
      return r.fulfill({ status: 204 });
    }
    if (table === "bootstrap") return r.fulfill({ status: 204 });
    if (table === "is_dev") return r.fulfill({ json: false });
    if (path.includes("/auth/")) return r.fulfill({ json: user });
    const arr = fixtures[table || ""] || [];
    const single = r.request().headers().accept?.includes("vnd.pgrst.object");
    await r.fulfill({ json: single ? arr[0] : arr });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Você faz parte desta família." }),
  ).toBeVisible();
}
test("feed de avisos: mais recente primeiro, collab e fotos", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  const posts = page.locator(".community-feed .feed-post");
  await expect(posts).toHaveCount(2);
  await expect(posts.first().locator("h3")).toHaveText("Culto de louvor");
  await expect(
    posts.first().locator(".post-author strong"),
  ).toHaveText("Pastor Thiago");
  await expect(posts.first().locator(".collab-chip")).toContainText("Obreiros");
  await expect(posts.first().locator(".post-images img")).toHaveCount(1);
  await expect(
    posts.first().locator(".post-author .avatar img"),
  ).toHaveAttribute("src", /avatars\/.*\.webp$/);
  await expect(
    posts.first().locator(".rich-body strong"),
  ).toHaveText("celebrar");
  await expect(posts.nth(1).locator("h3")).toHaveText("Há um lugar para você");
});
test("home e Mais aprovados, acessibilidade e links reais no mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await expect(
    page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("button"),
  ).toHaveCount(5);
  await page.screenshot({ path: "test-results/new-home.png", fullPage: true });
  await page.getByRole("button", { name: "Mais", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Mais", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Financeiro", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({ path: "test-results/new-more.png", fullPage: true });
  await page
    .getByRole("button", { name: "Acessibilidade", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Aumentar letras", exact: true })
    .click();
  await expect(page.locator("html")).toHaveClass("large-text");
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.getByRole("button", { name: "Mais", exact: true }).click();
  await page
    .getByRole("button", { name: "Pedidos de oração", exact: true })
    .click();
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(page.getByLabel("Seu pedido")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("novo sistema em todas as áreas administrativas e desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await setup(page, "admin");
  for (const label of [
    "Células",
    "Minhas atividades",
    "Pessoas e cargos",
    "Financeiro",
    "Meu perfil",
  ]) {
    await page.getByRole("button", { name: "Mais", exact: true }).click();
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.locator("#content h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  await page.getByRole("button", { name: "Mais", exact: true }).click();
  await page.getByRole("button", { name: "Financeiro", exact: true }).click();
  await page.screenshot({
    path: "test-results/new-finance-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
});

test("processo pastoral, contato ausente e jornada encontro-serviço", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, "member", "5553999999999");
  await page.getByRole("button", { name: "Mais", exact: true }).click();
  await page.getByRole("button", { name: "Servir", exact: true }).click();
  const link = page.getByRole("link", { name: "Quero servir · Conversar" });
  await expect(link).toHaveAttribute(
    "href",
    /^https:\/\/wa.me\/5553999999999\?text=/,
  );
  expect(decodeURIComponent((await link.getAttribute("href")) || "")).toContain(
    "Obreiros",
  );
  await expect(
    page.getByRole("button", { name: "Quero participar", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "test-results/pastoral-serving.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Início", exact: true }).click();
  await page.getByRole("button", { name: "Participar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Meu serviço neste encontro" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Confirmar presença", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Sua presença está confirmada!" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Concluir Preparar recepção", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Reabrir Preparar recepção",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/connected-event.png",
    fullPage: true,
  });
});
test("contato não configurado não permite entrada nem inventa WhatsApp", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: "Mais", exact: true }).click();
  await page.getByRole("button", { name: "Servir", exact: true }).click();
  await expect(
    page.getByText(/WhatsApp pastoral ainda não foi configurado/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Contato pastoral indisponível" }),
  ).toBeDisabled();
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
});

test("movimento reduzido e validação de fotos da igreja", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page, "admin");
  await page.getByRole("button", { name: "Mais", exact: true }).click();
  expect(
    await page
      .locator(".route-view")
      .evaluate((e) => getComputedStyle(e).animationName),
  ).toBe("none");
  await page
    .getByRole("button", { name: "Configurações da igreja", exact: true })
    .click();
  await page
    .getByLabel("Foto da comunidade")
    .setInputFiles({
      name: "invalid.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not an image"),
    });
  await expect(page.getByRole("alert")).toContainText(
    "Escolha uma imagem JPG, PNG ou WebP",
  );
  await expect(
    page.getByLabel("WhatsApp pastoral (código do país + DDD + número)"),
  ).toBeVisible();
});

test("comunidade no desktop mantém card e ações do post", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await setup(page);
  await page.getByRole("button", { name: "Comunidade", exact: true }).click();
  const post = page.locator(".community-feed .feed-post").first();
  await expect(post.locator(".post-title")).toHaveText("Culto de louvor");
  await expect(post.locator(".ig-actions .post-action")).toHaveCount(3);
  expect(await post.evaluate((e) => getComputedStyle(e).borderRadius)).not.toBe(
    "0px",
  );
  await page.screenshot({
    path: "test-results/community-desktop.png",
  });
});

test("interações no aviso: reagir, comentar e compartilhar com link público", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await page.getByRole("button", { name: "Comunidade", exact: true }).click();
  const post = page.locator(".community-feed .feed-post").first();
  await expect(post.locator("h3")).toHaveText("Culto de louvor");
  const mobile = await post.boundingBox();
  expect(mobile?.width || 0).toBeGreaterThan(380);
  expect(Math.round(mobile?.x || 0)).toBe(0);

  // The photo keeps its own proportion instead of being cropped to a grid.
  expect(
    await post
      .locator(".post-images img")
      .evaluate((e) => getComputedStyle(e).objectFit),
  ).not.toBe("cover");

  // React with a single tap (hold + drag also opens the picker on touch).
  await post.locator(".reaction-zone > .post-action").click();
  await expect(post.locator(".reaction-zone > .post-action")).toContainText(
    "Amei",
  );
  await expect(post.locator(".reaction-summary")).toContainText("❤️");

  // Comment opens a bottom sheet.
  await post.getByRole("button", { name: /Comentar/ }).click();
  const sheet = post.getByRole("dialog", { name: /Comentários/ });
  await expect(sheet).toBeVisible();
  await post.getByLabel("Escreva um comentário").fill("Estaremos lá!");
  await post.getByRole("button", { name: "Enviar comentário" }).click();
  await expect(post.locator(".comment-body p")).toHaveText("Estaremos lá!");
  // The comment author's real photo is shown, not just an initial.
  await expect(post.locator(".comment-avatar img")).toHaveAttribute(
    "src",
    /avatars\/.*\.webp$/,
  );
  await page.mouse.move(2, 2);
  await page.waitForTimeout(350);
  await page.screenshot({
    path: "test-results/post-interactions.png",
  });
  await post.getByRole("button", { name: "Fechar comentários" }).click();
  await expect(sheet).toHaveCount(0);

  // Share: public single-post link plus the app download button.
  await post.getByRole("button", { name: "Compartilhar" }).click();
  const share = page.getByRole("dialog", { name: "Compartilhar aviso" });
  await expect(share).toBeVisible();
  await expect(share.locator(".share-link span")).toContainText("/p/n2");
  await expect(
    share.getByRole("link", { name: "Baixar o app" }),
  ).toHaveAttribute("href", "/baixar");
  await expect(
    share.getByRole("link", { name: "Ver postagem pública" }),
  ).toHaveAttribute("href", /\/p\/n2$/);
});

test("composer de aviso parece uma postagem, não um formulário", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page, "admin");
  await page.getByRole("button", { name: "Comunidade", exact: true }).click();
  await page.getByRole("button", { name: "Publicar aviso", exact: true }).click();

  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByPlaceholder("Dê um título ao seu aviso"),
  ).toBeVisible();
  await expect(
    page.getByPlaceholder("O que você quer compartilhar com a igreja?"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Negrito" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Itálico" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Só eu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Obreiros" })).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("button", {
      name: "Publicar aviso",
      exact: true,
    }),
  ).toBeDisabled();

  await page
    .getByPlaceholder("Dê um título ao seu aviso")
    .fill("Projeto de Rua");
  await page
    .getByPlaceholder("O que você quer compartilhar com a igreja?")
    .fill("**Amanhã, 19h**, vamos juntos às ruas.");
  await page.getByRole("button", { name: "Obreiros", exact: true }).click();
  await page.screenshot({
    path: "test-results/composer.png",
    fullPage: true,
  });
  const publish = page.getByRole("dialog").getByRole("button", {
    name: "Publicar aviso",
    exact: true,
  });
  await expect(publish).toBeEnabled();
  await publish.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("post público isolado e rota de download convidam a instalar", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/p/n2");
  await expect(
    page.getByRole("heading", { name: "Culto de louvor" }),
  ).toBeVisible();
  await expect(page.locator(".public-card .rich-body strong")).toHaveText(
    "celebrar",
  );
  await expect(page.locator(".public-card .collab-chip")).toContainText(
    "Obreiros",
  );
  await expect(page.locator(".public-stats")).toContainText("comentários");
  await expect(
    page.getByRole("link", { name: "Baixar o app" }).first(),
  ).toHaveAttribute("href", "/baixar");
  await page.screenshot({
    path: "test-results/public-post.png",
    fullPage: true,
  });

  await page.goto("/baixar");
  await expect(
    page.getByRole("heading", { name: "Leve a GraçaSync no bolso." }),
  ).toBeVisible();
  await expect(
    page.getByText(/Adicionar à Tela de Início/).first(),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/download-page.png",
    fullPage: true,
  });
});

test("foto de perfil otimiza para WebP e salva no perfil", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let avatarUrl = "";
  let uploadedPath = "";
  let uploadedType = "";

  await setup(page);

  await page.route("**/rest/v1/profiles*", async (route) => {
    const profileRow = {
      id: uid,
      church_id: cid,
      ministry_id: "m1",
      full_name: "Ana Souza",
      member_type: "membro",
      role: "member",
      avatar_url: avatarUrl,
    };
    const accept = route.request().headers().accept || "";
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        accept.includes("vnd.pgrst.object") ? profileRow : [profileRow],
      ),
    });
  });

  await page.route("**/storage/v1/object/church-branding/**", async (route) => {
    if (route.request().method() === "POST") {
      uploadedPath = new URL(route.request().url()).pathname;
      uploadedType = route.request().postDataBuffer()?.toString("latin1") || "";
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ Key: uploadedPath }),
      });
    }
    return route.fulfill({ status: 200, body: "" });
  });

  await page.route("**/rest/v1/rpc/set_avatar", async (route) => {
    const body = route.request().postDataJSON();
    avatarUrl = String(body?.url || "");
    return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
  });

  // 1x1 PNG pixel
  const pngBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );

  await page.goto("/");
  await page.getByRole("button", { name: "Mais" }).click();
  await page.getByRole("button", { name: /Ana Souza/ }).click();
  await expect(page.getByRole("heading", { name: "Meus dados" })).toBeVisible();

  await page.locator('.settings-avatar-actions input[type="file"]').setInputFiles({
    name: "foto.png",
    mimeType: "image/png",
    buffer: pngBytes,
  });

  await expect(page.getByText("Foto de perfil atualizada.")).toBeVisible();
  expect(uploadedPath).toMatch(/\/avatars\/.+\.webp$/);
  expect(uploadedType).toContain("image/webp");
  expect(avatarUrl).toMatch(/\.webp$/);
});
