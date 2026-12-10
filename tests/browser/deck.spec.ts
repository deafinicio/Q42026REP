import { test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
test("cover, clicker, contents and boundaries", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Протимінна",
  );
  await page.getByRole("button", { name: "Розпочати перегляд" }).click();
  await expect(page).toHaveURL(/#results$/);
  await page.keyboard.press("PageDown");
  await expect(page).toHaveURL(/#camp$/);
  await page.keyboard.press("PageDown");
  await expect(page).toHaveURL(/#camp\/wall$/);
  await page.keyboard.press("PageDown");
  await expect(page).toHaveURL(/#map$/);
  await page.keyboard.press("End");
  await expect(page).toHaveURL(/#finale$/);
  await expect(
    page.getByRole("button", { name: "Наступний розділ" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Зміст", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Статистика/ })
    .click();
  await expect(page.getByTestId("dynamics-total")).toHaveText("3 467");
  const plot = page.getByRole("group", { name: "Учасники за місяцями" });
  await expect(plot.getByRole("button")).toHaveCount(4);
  await plot.getByRole("button", { name: /Вересень 2026: 876/ }).click();
  await expect(page.getByTestId("dynamics-total")).toHaveText("876");
  await expect(page.getByText("Ключові події")).toBeVisible();
  await expect(page.getByText(/63 учнів/)).toBeVisible();
  await page.getByRole("button", { name: "Сесії", exact: true }).click();
  await expect(page.getByTestId("dynamics-total")).toHaveText("41");
  await page.getByRole("button", { name: "Увесь період" }).click();
  await expect(page.getByTestId("dynamics-total")).toHaveText("167");
  await page
    .getByRole("group", { name: "Місяці", exact: true })
    .getByRole("button", { name: /Грудень/ })
    .click();
  await expect(
    page.getByText("Дані за цей місяць ще не внесено."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Увесь період" }).click();
  await page.getByRole("button", { name: "Громади", exact: true }).click();
  await expect(page.getByText(/повторюватися/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("local values survive reload", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Налаштування показу" }).click();
  await page.getByRole("button", { name: "Редагувати звіт" }).click();
  await page
    .getByRole("navigation", { name: "Кімната для редагування" })
    .getByRole("button", { name: "Статистика", exact: true })
    .click();
  await page.getByRole("spinbutton", { name: "Сесії", exact: true }).fill("0");
  await page.getByLabel("Ключові події").fill("Перевірка редактора");
  await page.getByRole("button", { name: "Зберегти чернетку" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("./#august");
  await page.reload();
  await expect(page.getByText("Перевірка редактора")).toBeVisible();
  await expect(page.locator(".dynamics-month-detail dd")).toHaveText([
    "830",
    "0",
    "3",
  ]);
});
test("offline without graphics acceleration", async ({ page, context }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Розпочати перегляд" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Робота в цифрах",
  );
  await expect(page.locator(".ex-poster")).toBeVisible();
});
test("baked scene is visually stable across navigation", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.setViewportSize({ width: 1000, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const poster = page.locator(".ex-poster");
  await poster.evaluate((e: HTMLImageElement) => e.decode());
  await expect(poster).toHaveScreenshot("exhibition-cover.png", {
    scale: "css",
  });
  await page.getByRole("button", { name: "Розпочати перегляд" }).click();
  await page.keyboard.press("Home");
  await expect(poster).toHaveScreenshot("exhibition-cover.png", {
    scale: "css",
  });
});
test("six themed entrances and editable camp photos", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const entrances = page.getByRole("navigation", { name: "Зали виставки" });
  await expect(entrances.getByRole("button")).toHaveCount(6);
  for (const [title, id, theme] of [
    ["Статистика", "results", "Робота в цифрах"],
    ["Літній табір", "camp", "Regional Summer Camp 2026"],
    ["Дашборд", "map", "Дашборд і мапа сесій"],
    ["Класи безпеки", "safety", "Оснащуємо класи безпеки"],
    ["Освітній простір", "studio", "Цифровий освітній простір"],
    ["VR-ігри", "vr", "Навчальні ігри у VR"],
  ]) {
    await entrances
      .getByRole("button", { name: "Увійти в зал · " + title, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp("#" + id + "$"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(theme);
    await expect(page.locator(".ex-world")).toHaveAttribute("data-exhibit", id);
    await page.keyboard.press("Home");
  }
  await entrances
    .getByRole("button", { name: "Увійти в зал · Літній табір", exact: true })
    .click();
  await page.getByRole("button", { name: "Додати фото", exact: true }).click();
  await expect(
    page
      .getByRole("navigation", { name: "Кімната для редагування" })
      .getByRole("button", { name: "Літній табір", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const image = {
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1EAAAAASUVORK5CYII=",
      "base64",
    ),
  };
  await page
    .locator('input[type="file"][accept^="image/"]')
    .setInputFiles(image);
  await page
    .getByRole("textbox", { name: "Підпис фото 1" })
    .fill("Тестове фото");
  await page.getByRole("button", { name: "Зберегти чернетку" }).click();
  await page.getByRole("button", { name: "Фотостінка", exact: true }).click();
  await expect(page.locator(".ex-world")).toHaveAttribute(
    "data-view",
    "gallery",
  );
  await page
    .getByRole("group", { name: "Фотостінка" })
    .getByRole("button", { name: "Тестове фото" })
    .click();
  await expect(
    page.getByRole("dialog").getByRole("img", { name: "Тестове фото" }),
  ).toBeVisible();
});
test("clicker advances through all photos then the live map, dashboard, studio and VR", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/report.json", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.months[0].photos = Array.from({ length: 4 }, (_, i) => ({
      src: "assets/exhibition/studio.webp",
      caption: "Кадр " + (i + 1),
    }));
    await route.fulfill({ response, json: data });
  });
  const service = "https://deafinicio.github.io/mine-risk-map/";
  await page.route(service, (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: "<h1>Сесії на мапі</h1>",
    }),
  );
  await page.route(service + "dashboard.html?edition=20261208", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: "<h1>Аналітика</h1>",
    }),
  );
  await page.goto("./#camp");
  await expect(
    page.getByRole("heading", { name: "Regional Summer Camp 2026" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Відкрити фото 4" }),
  ).toBeVisible();
  const next = () => page.keyboard.press("PageDown");
  const prev = () => page.keyboard.press("PageUp");
  await next();
  await expect(
    page.getByRole("heading", { name: "Фотостінка", exact: true }),
  ).toBeVisible();
  for (let i = 1; i <= 4; i++) {
    await next();
    await expect(
      page.getByRole("dialog").getByRole("img", { name: "Кадр " + i }),
    ).toBeVisible();
  }
  const photoRect = await page.getByRole("dialog").boundingBox();
  expect(photoRect?.width).toBe(page.viewportSize()?.width);
  expect(photoRect?.height).toBe(page.viewportSize()?.height);
  await prev();
  await expect(
    page.getByRole("dialog").getByRole("img", { name: "Кадр 3" }),
  ).toBeVisible();
  await next();
  await next();
  await expect(
    page.getByRole("heading", { name: "Дашборд і мапа сесій", exact: true }),
  ).toBeVisible();
  await next();
  await expect(
    page.frameLocator('iframe[title="Мапа сесій"]').getByText("Сесії на мапі"),
  ).toBeVisible();
  await next();
  await expect(
    page.frameLocator('iframe[title="Дашборд мапи"]').getByText("Аналітика"),
  ).toBeVisible();
  await prev();
  await expect(
    page.frameLocator('iframe[title="Мапа сесій"]').getByText("Сесії на мапі"),
  ).toBeVisible();
  await next();
  await next();
  await expect(page).toHaveURL(/#safety$/);
  await expect(page.locator(".room-figure")).toHaveText("14");
  await next();
  await expect(page).toHaveURL(/#safety\/wall$/);
  await next();
  await expect(
    page.getByRole("heading", {
      name: "Цифровий освітній простір",
      exact: true,
    }),
  ).toBeVisible();
  await next();
  await expect(page).toHaveURL(/#studio\/wall$/);
  await next();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("img", { name: "Візуалізація Цифрового освітнього простору" }),
  ).toBeVisible();
  await next();
  await expect(page).toHaveURL(/#studio\/photo-2$/);

  await next();
  await expect(
    page.getByRole("heading", { name: "Навчальні ігри у VR", exact: true }),
  ).toBeVisible();
  await next();
  await expect(page).toHaveURL(/#vr\/wall$/);
  await next();
  await expect(
    page.getByRole("dialog").getByRole("img", { name: /Інформаційний плакат/ }),
  ).toBeVisible();
  await next();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("img", { name: /Ілюстрація віртуального маршруту/ }),
  ).toBeVisible();
  await next();
  await expect(page).toHaveURL(/#finale$/);
  await expect(page.locator(".ex-world")).toHaveAttribute(
    "data-exhibit",
    "foyer",
  );
  await prev();
  await expect(page).toHaveURL(/#vr\/photo-2$/);
});
test("clicker works with focus inside the same-origin map and dashboard", async ({
  page,
}) => {
  const host = "https://deafinicio.github.io";
  await page.route(host + "/Q42026REP/**", (route) => {
    const asset = new URL(route.request().url()).pathname.slice(
      "/Q42026REP/".length,
    );
    return route.fulfill({ path: resolve("dist", asset || "index.html") });
  });
  await page.route(host + "/mine-risk-map/**", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: '<button id="inside">Взаємодія з мапою</button>',
    }),
  );
  await page.goto(host + "/Q42026REP/#map/map");
  for (const title of ["Мапа сесій", "Дашборд мапи"]) {
    const control = page
      .frameLocator('iframe[title="' + title + '"]')
      .locator("#inside");
    await control.click();
    await page.keyboard.press("PageDown");
    await expect(page).toHaveURL(
      title === "Мапа сесій" ? /#map\/dashboard$/ : /#safety$/,
    );
  }
});
test("peer editor exchanges signaling and handles available network routes", async ({
  browser,
}) => {
  const a = await browser.newContext(),
    b = await browser.newContext();
  const left = await a.newPage(),
    right = await b.newPage();
  try {
    for (const page of [left, right]) {
      await page.goto("http://127.0.0.1:4173/Q42026REP/");
      await page.getByRole("button", { name: "Налаштування показу" }).click();
      await page.getByRole("button", { name: "Редагувати звіт" }).click();
      await page
        .getByRole("navigation", { name: "Кімната для редагування" })
        .getByRole("button", { name: "Статистика", exact: true })
        .click();
      await page
        .getByText("Спільне редагування в локальній мережі", { exact: true })
        .click();
    }
    await left.getByRole("button", { name: "Створити запрошення" }).click();
    const offer = await left.getByLabel("Код для колеги").inputValue();
    await left
      .getByRole("spinbutton", { name: "Сесії", exact: true })
      .fill("5");
    await right.getByLabel("Запрошення або відповідь колеги").fill(offer);
    await right.getByRole("button", { name: "Прийняти код" }).click();
    const answer = await right.getByLabel("Код для колеги").inputValue();
    await left.getByLabel("Запрошення або відповідь колеги").fill(answer);
    await left.getByRole("button", { name: "Прийняти код" }).click();
    const hasRoute = (code: string) =>
      /^a=candidate:/m.test(JSON.parse(code).sdp);
    if (!hasRoute(offer) || !hasRoute(answer)) {
      await expect(left.getByText(/Браузер не надав локального/)).toBeVisible();
      await expect(
        right.getByText(/Браузер не надав локального/),
      ).toBeVisible();
      return;
    }
    await expect(right.getByText(/З’єднано\./)).toBeVisible({ timeout: 20000 });
    await expect(
      right.getByRole("spinbutton", { name: "Сесії", exact: true }),
    ).toHaveValue("5");
    await left
      .getByRole("spinbutton", { name: "Сесії", exact: true })
      .fill("4");
    await expect(
      right.getByRole("spinbutton", { name: "Сесії", exact: true }),
    ).toHaveValue("4");
    await right.getByLabel("Ключові події").fill("Подія");
    await expect(left.getByLabel("Ключові події")).toHaveValue("Подія");
  } finally {
    await a.close();
    await b.close();
  }
});
test("the 3D portal starts a camera flight and arrives inside the room", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("./?webgl=1");
  const world = page.locator('.ex-world[data-renderer="WebGL 2"]');
  await expect(world).toBeVisible({ timeout: 20000 });
  const canvas = world.locator("canvas");
  const box = (await canvas.boundingBox())!;
  await canvas.click({
    position: { x: box.width * 0.27, y: box.height * 0.54 },
  });
  await expect(page).toHaveURL(/#camp$/);
  await expect(canvas).toHaveAttribute("data-moving", "true");
  await expect(canvas).not.toHaveAttribute("data-moving", "true", {
    timeout: 6000,
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Regional Summer Camp 2026",
  );
  await page.getByRole("button", { name: "Фотостінка", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-moving", "true");
  await expect(canvas).not.toHaveAttribute("data-moving", "true", {
    timeout: 6000,
  });
  await expect(world).toHaveAttribute("data-view", "gallery");
  await page.keyboard.press("End");
  await expect(page).toHaveURL(/#finale$/);
  await expect(canvas).toHaveAttribute("data-moving", "true");
  await expect(canvas).not.toHaveAttribute("data-moving", "true", {
    timeout: 7000,
  });
  await expect(world).toHaveAttribute("data-exhibit", "foyer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    "Дякуємо за увагу.",
  );
});

test("every clicker key traverses all rooms, photos, embedded tools and finale in both directions", async ({
  browser,
}) => {
  for (const [key, reverse] of [
    ["PageDown", "PageUp"],
    ["ArrowRight", "ArrowLeft"],
    ["Space", "ArrowLeft"],
  ]) {
    const context = await browser.newContext({
      serviceWorkers: "block",
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    try {
      const host = "https://deafinicio.github.io";
      await page.route(host + "/Q42026REP/**", (route) => {
        const asset = new URL(route.request().url()).pathname.slice(
          "/Q42026REP/".length,
        );
        return route.fulfill({ path: resolve("dist", asset || "index.html") });
      });
      await page.route("**/report.json", async (route) => {
        const data = JSON.parse(
          await readFile(resolve("public/report.json"), "utf8"),
        );
        const photo = (caption: string) => ({
          src: "assets/exhibition/studio.webp",
          caption,
        });
        data.months[0].photos = [photo("Табір 1"), photo("Табір 2")];
        data.months[1].photos = [photo("Статистика 1"), photo("Статистика 2")];
        data.slides = {
          safety: {
            uk: {
              label: "Класи безпеки",
              title: "Класи безпеки",
              date: "",
              description: "",
              items: [],
            },
            en: {
              label: "Safety classrooms",
              title: "Safety classrooms",
              date: "",
              description: "",
              items: [],
            },
            photos: [photo("Класи 1"), photo("Класи 2")],
          },
        };
        await route.fulfill({ json: data });
      });
      await page.route(host + "/mine-risk-map/**", (route) =>
        route.fulfill({
          contentType: "text/html; charset=utf-8",
          // The map can update its filters before the parent attaches the clicker.
          body: '<button id="inside">Map interaction</button><script>history.replaceState(null,"",location.pathname+"?filter=active#view")</script>',
        }),
      );
      await page.goto(host + "/Q42026REP/");
      await page.getByRole("button", { name: "Розпочати перегляд" }).waitFor();
      const route = [
        "results",
        "results/wall",
        "results/photo-1",
        "results/photo-2",
        "camp",
        "camp/wall",
        "camp/photo-1",
        "camp/photo-2",
        "map",
        "map/map",
        "map/dashboard",
        "safety",
        "safety/wall",
        "safety/photo-1",
        "safety/photo-2",
        "studio",
        "studio/wall",
        "studio/photo-1",
        "studio/photo-2",
        "vr",
        "vr/wall",
        "vr/photo-1",
        "vr/photo-2",
        "finale",
      ];
      async function focusTool() {
        const iframe = page.locator(".map-screen iframe");
        if (await iframe.count()) {
          await page
            .frameLocator(".map-screen iframe")
            .locator("#inside")
            .click();
        }
      }
      // Keep focus on a button to exercise Space from presentation controls too.
      await page.getByRole("button", { name: "Зміст", exact: true }).focus();
      for (const hash of route) {
        await focusTool();
        await page.keyboard.press(key);
        await expect(page).toHaveURL(new RegExp("#" + hash + "$"));
        if (hash === "results")
          await expect(
            page.getByRole("button", { name: "Фотостінка", exact: true }),
          ).toBeVisible();
      }
      await expect(
        page.getByRole("heading", { level: 1 }),
      ).toHaveAccessibleName("Дякуємо за увагу.");
      await expect(page.locator(".ex-world")).toHaveAttribute(
        "data-exhibit",
        "foyer",
      );
      await expect(
        page.getByRole("button", { name: "Наступний розділ" }),
      ).toBeDisabled();
      for (const hash of [...route.slice(0, -1)].reverse().concat("cover")) {
        await focusTool();
        await page.keyboard.press(reverse);
        await expect(page).toHaveURL(new RegExp("#" + hash + "$"));
      }
    } finally {
      await context.close();
    }
  }
});
