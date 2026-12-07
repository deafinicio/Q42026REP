import { test, expect } from "@playwright/test";
test("cover, clicker, contents and boundaries", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Протимінна",
  );
  await page.getByRole("button", { name: "Розпочати перегляд" }).click();
  await expect(page).toHaveURL(/#august$/);
  await page.keyboard.press("PageDown");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Робота з громадами",
  );
  await page.keyboard.press("End");
  await expect(
    page.getByRole("button", { name: "Наступний розділ" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Зміст", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Динаміка/ })
    .click();
  await page.getByRole("combobox").selectOption("communities");
  await expect(page.getByText(/повторюватися/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press("Home");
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
  await page.getByRole("spinbutton", { name: "Сесії", exact: true }).fill("0");
  await page.getByLabel("Ключові події").fill("Перевірка редактора");
  await page.getByRole("button", { name: "Зберегти чернетку" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("./#august");
  await page.reload();
  await expect(page.getByText("Перевірка редактора")).toBeVisible();
  await expect(page.locator(".room-metrics b").first()).toHaveText("0");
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
    "Безпечна поведінка",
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
test("four entrances and photo walls work before and after a photo is added", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  for (const [title, id, theme] of [
    ["Серпень", "august", "Безпечна поведінка"],
    ["Вересень", "september", "Робота з громадами"],
    ["Жовтень", "october", "Географія роботи"],
    ["Листопад", "november", "Цифровий освітній простір"],
  ]) {
    await page
      .getByRole("button", { name: "Увійти в зал · " + title, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp("#" + id + "$"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(theme);
    await expect(page.locator(".ex-photo-grid .empty")).toHaveCount(3);
    await page.getByRole("button", { name: "Фотостінка", exact: true }).click();
    await expect(page.locator(".ex-world")).toHaveAttribute(
      "data-view",
      "gallery",
    );
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Фотостінка",
    );
    await page.getByRole("button", { name: "До входу" }).click();
  }
  await page
    .getByRole("button", { name: "Увійти в зал · Листопад", exact: true })
    .click();
  await page.getByRole("button", { name: "Додати фото", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Листопад", exact: true }).last(),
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
  await page.getByRole("button", { name: "Відкрити фото 1" }).click();
  await expect(
    page.getByRole("dialog").getByRole("img", { name: "Тестове фото" }),
  ).toBeVisible();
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
        .getByText("Спільне редагування в локальній мережі", { exact: true })
        .click();
    }
    await left.getByRole("button", { name: "Створити запрошення" }).click();
    const offer = await left.getByLabel("Код для колеги").inputValue();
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
    position: { x: box.width * 0.38, y: box.height * 0.54 },
  });
  await expect(page).toHaveURL(/#september$/);
  await expect(canvas).toHaveAttribute("data-moving", "true");
  await expect(canvas).not.toHaveAttribute("data-moving", "true", {
    timeout: 6000,
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Робота з громадами",
  );
  await page.getByRole("button", { name: "Фотостінка", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-moving", "true");
  await expect(canvas).not.toHaveAttribute("data-moving", "true", {
    timeout: 6000,
  });
  await expect(world).toHaveAttribute("data-view", "gallery");
});
