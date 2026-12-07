import { test, expect } from "@playwright/test";
test("cover, clicker, contents and boundaries", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Хроніка",
  );
  await page.getByRole("button", { name: "Розпочати перегляд" }).click();
  await expect(page).toHaveURL(/#september$/);
  await page.keyboard.press("PageDown");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Жовтень.");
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
  await page.goto("./#september");
  await page.reload();
  await expect(page.getByText("Перевірка редактора")).toBeVisible();
  await expect(page.locator(".metrics b").first()).toHaveText("0");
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Вересень.");
  await expect(page.locator(".poster")).toBeVisible();
});
test("baked scene is visually stable across navigation", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.setViewportSize({ width: 1000, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const poster = page.locator(".poster");
  await poster.evaluate((e: HTMLImageElement) => e.decode());
  await expect(poster).toHaveScreenshot("relief-cover.png", { scale: "css" });
  await page.getByRole("button", { name: "Розпочати перегляд" }).click();
  await page.keyboard.press("Home");
  await expect(poster).toHaveScreenshot("relief-cover.png", { scale: "css" });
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
