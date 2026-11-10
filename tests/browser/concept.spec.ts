import { test, expect } from "@playwright/test";
import fs from "node:fs";
const headers = { Authorization: "Dev local" };
const mapRoot = process.env.SLOPEMATE_TEST_MAPS || "map-data";
const catalogFile = `${mapRoot}/catalog.json`;
const realDombay =
  fs.existsSync(catalogFile) &&
  Boolean(
    JSON.parse(fs.readFileSync(catalogFile, "utf8")).files?.["ru-dombay"],
  );
for (const [width, height] of [
  [375, 812],
  [390, 844],
  [430, 932],
]) {
  test(`approved concept eight functional screens ${width}`, async ({
    page,
    context,
  }) => {
    test.skip(
      !realDombay,
      "Requires the real prepared Dombay package in an isolated SLOPEMATE_TEST_MAPS directory; see docs/APPROVED_CONCEPT_RU.md",
    );
    test.setTimeout(120000);
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("https://telegram.org/**", (r) => r.abort());
    await page.route(
      /https:\/\/.*tile\.(opentopomap|openstreetmap)\.org\//,
      (r) => r.abort(),
    );
    for (const s of await (
      await page.request.get("/api/sessions", { headers })
    ).json())
      await page.request.delete(`/api/sessions/${s.id}`, { headers });
    await page.request.put("/api/profile", {
      headers,
      data: {
        nickname: "Тестовый райдер",
        sport: "snowboard",
        level: "confident",
        discipline: "all",
        resort: "Домбай",
        equipment: "",
      },
    });
    await page.addInitScript(() =>
      localStorage.setItem("slopemate:resort", "ru-dombay"),
    );
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({
      latitude: 43.29,
      longitude: 41.65,
      accuracy: 4,
    });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Привет!", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".splash")).toHaveCount(0);
    const nav = async (name: string) => {
      await page
        .getByRole("navigation")
        .getByRole("button", { name, exact: true })
        .click();
    };
    const shot = async (name: string) => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(180);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `artifacts/approved-concept/${width}/${name}.png`,
        animations: "disabled",
      });
    };
    await nav("Прогресс");
    await expect(
      page.getByText("Пока нет данных", { exact: true }),
    ).toBeVisible();
    await shot("empty-progress");
    // Explicitly SYNTHETIC GPS fixture, stored only in the Playwright in-memory DB.
    const start = Date.now() - 3600000;
    const points = Array.from({ length: 160 }, (_, i) => ({
      lat: 43.295 - i * 0.000065,
      lon: 41.647 + Math.sin(i / 14) * 0.001,
      t: start + i * 5000,
      alt: 3100 - i * 4,
      accuracy: 4,
      altAccuracy: 3,
    }));
    const response = await page.request.post("/api/sessions", {
      headers,
      data: {
        id: crypto.randomUUID(),
        points,
        started: start,
        resort: "Домбай",
        trip: "СИНТЕТИЧЕСКИЙ ВИЗУАЛЬНЫЙ ТЕСТ",
        skiResortId: "ru-dombay",
      },
    });
    expect(response.ok()).toBe(true);
    const session = await response.json();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Привет!", exact: true }),
    ).toBeVisible();
    await shot("home");
    await page
      .getByRole("button", { name: "Начать запись", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Начать GPS-запись", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Приостановить" }),
    ).toBeVisible();
    await shot("ride");
    await page.getByRole("button", { name: "Приостановить" }).click();
    await page.getByRole("button", { name: "Главная", exact: true }).click();
    await nav("Прогресс");
    await expect(
      page.getByText("Личные рекорды", { exact: true }),
    ).toBeVisible();
    await shot("progress");
    await page.getByRole("button", { name: "Год", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: `Год ${new Date().getFullYear()}` }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Сезон", exact: true }).click();
    await nav("Записи");
    await expect(page.locator(".session-row").first()).toBeVisible();
    await shot("history");
    await page.getByRole("button", { name: "Фильтры", exact: true }).click();
    await expect(
      page.getByRole("switch", { name: "Трассы", exact: true }),
    ).toBeChecked();
    await page.getByRole("switch", { name: "Трассы", exact: true }).uncheck();
    await page.getByRole("switch", { name: "Трассы", exact: true }).check();
    const switchBox = await page
      .getByRole("switch", { name: "Трассы", exact: true })
      .boundingBox();
    const labelBox = await page
      .locator(".switch-row span")
      .first()
      .boundingBox();
    expect(switchBox!.x).toBeGreaterThan(labelBox!.x + labelBox!.width);
    await shot("filters");
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "Фильтры", exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Фильтры", exact: true }).click();
    await page.getByRole("button", { name: "Применить", exact: true }).click();
    await page.locator(".session-row").first().click();
    await expect(page.getByText("GPS-ЗАПИСЬ", { exact: true })).toBeVisible();
    await shot("details");
    await page
      .getByRole("button", { name: "Развернуть карту", exact: true })
      .click();
    expect(
      (await page.locator(".detail-map.expanded").boundingBox())!.height,
    ).toBeGreaterThan(height * 0.9);
    await page
      .getByRole("button", { name: "Свернуть карту", exact: true })
      .click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Экспортировать GPX" }).click();
    expect((await downloadPromise).suggestedFilename()).toBe(
      `slopemate-${session.id}.gpx`,
    );
    await nav("Карта");
    await expect(page.locator(".ski-map")).toHaveAttribute(
      "data-source-lines",
      "149",
    );
    await shot("map");
    await page.getByRole("button", { name: "OSM", exact: true }).click();
    await expect(page.locator(".ski-map")).toHaveAttribute(
      "data-map-mode",
      "osm",
    );
    await page.getByRole("button", { name: "Трассы", exact: true }).click();
    await nav("Главная");
    await page.getByRole("button", { name: "Домбай", exact: true }).click();
    await shot("resort");
    await page.getByRole("button", { name: "Погода", exact: true }).click();
    await expect(page.getByText("Прогноз недоступен")).toBeVisible();
    await shot("weather-unavailable");
    await nav("Профиль");
    await shot("profile");
    await page.getByRole("button", { name: "Достижения", exact: true }).click();
    await shot("achievements");
    await nav("Профиль");
    await page
      .getByRole("button", { name: "Избранные курорты", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Добавить из каталога", exact: true })
      .click();
    await shot("resort-search");
    await page.getByRole("button", { name: "Избранное: Домбай" }).click();
    await nav("Профиль");
    await page
      .getByRole("button", { name: "Избранные курорты", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Избранное: Домбай" }),
    ).toHaveAttribute("aria-pressed", "true");
    await nav("Профиль");
    await page.getByRole("button", { name: "Настройки", exact: true }).click();
    await page.getByLabel("Никнейм", { exact: true }).fill("Тестовый профиль");
    await page
      .getByRole("button", { name: "Сохранить профиль", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Профиль сохранён", exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
    fs.mkdirSync("artifacts/approved-concept", { recursive: true });
    fs.writeFileSync(
      `artifacts/approved-concept/${width}/provenance.json`,
      JSON.stringify(
        {
          width,
          height,
          geometry: "real prepared Dombay OSM",
          gps: "SYNTHETIC test fixture, not a user recording",
          database: ":memory:",
          terrain:
            "external tile requests explicitly aborted; no real relief claimed",
          background:
            "original AI-generated decorative alpine landscape, not Dombay",
          reference: "sole image provided in conversation",
        },
        null,
        2,
      ),
    );
  });
}
