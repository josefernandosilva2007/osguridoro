import { test, expect } from "@playwright/test";
test("agenda, pausa, recuperação e exclusão", async ({ page: p }) => {
  await p.goto("/");
  await p.getByText("Iniciar sessão").waitFor();
  await p.keyboard.press("Control+n");
  await p.getByLabel("Título").fill("Revisão");
  await p.getByText("Salvar", { exact: true }).click();
  const block = p.locator(".event").first();
  await expect(block).toBeVisible();
  const box = (await block.boundingBox())!;
  await p.mouse.move(box.x + 12, box.y + 10);
  await p.mouse.down();
  await p.mouse.move(box.x + 12, box.y + 46, { steps: 5 });
  await p.mouse.up();
  await expect(block).toContainText("07:30");
  await block.click();
  await p.getByText("Focar", { exact: true }).click();
  await expect(p.getByText("Pausar")).toBeVisible();
  await p.getByText("Pausar").click();
  await p.reload();
  await expect(p.getByText("Continuar")).toBeVisible();
  await p.getByTitle("Finalizar", { exact: true }).click();
  await expect(p.getByText("1 sessão", { exact: false })).toBeVisible();
  await p.getByTitle("Planner · Ctrl+2").click();
  await block.click();
  p.once("dialog", (d) => d.accept());
  await p.getByTitle("Excluir", { exact: true }).click();
  await expect(block).toHaveCount(0);
  await p.reload();
  await expect(p.getByText("1 sessão", { exact: false })).toBeVisible();
});
test("preferências, categorias e teclado", async ({ page: p }) => {
  await p.goto("/");
  await p.getByText("Iniciar sessão").waitFor();
  await p.keyboard.press("Control+5");
  await p
    .getByRole("combobox", { name: "Tema", exact: true })
    .selectOption("Claro");
  await p.getByTitle("Nova categoria").click();
  await p.getByLabel("Nome", { exact: true }).fill("Leitura");
  await p.getByText("Salvar", { exact: true }).click();
  await p.reload();
  await expect(p.locator(".app")).toHaveClass(/light/);
  await p.keyboard.press("Control+n");
  await p
    .getByRole("combobox", { name: "Categoria", exact: true })
    .selectOption({ label: "Leitura" });
  await p.keyboard.press("Escape");
  await expect(p.locator("dialog")).toHaveCount(0);
  await p.keyboard.press("Control+1");
  await p.keyboard.press("Space");
  await expect(p.getByText("Pausar")).toBeVisible();
  await p.keyboard.press("Space");
  await expect(p.getByText("Continuar")).toBeVisible();
});
test("regressivo finaliza em outra página e registra uma vez", async ({
  page: p,
}) => {
  await p.clock.install();
  await p.goto("/");
  await p.getByTitle("Duração personalizada").click();
  await p.getByLabel("Minutos").fill("1");
  await p.getByText("Aplicar").click();
  await p.getByText("Iniciar sessão").click();
  await p.keyboard.press("Control+3");
  await p.clock.fastForward(62000);
  await expect(p.getByText("Histórico de sessões (1)")).toBeVisible();
  await p.reload();
  await expect(p.getByText("Iniciar sessão")).toBeVisible();
});
