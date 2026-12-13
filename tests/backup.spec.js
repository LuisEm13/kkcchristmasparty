import { test, expect } from "@playwright/test";
import { zipSync, strToU8 } from "fflate";
const sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relationships =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const book = zipSync({
  "xl/workbook.xml": strToU8(
    `<workbook xmlns="${sheet}" xmlns:r="${relationships}"><sheets><sheet name="Party" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  ),
  "xl/_rels/workbook.xml.rels": strToU8(
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${relationships}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
  ),
  "xl/worksheets/sheet1.xml": strToU8(
    `<worksheet xmlns="${sheet}"><dimension ref="A1:A4"/><sheetData>${["Name", "Sam", "Beth", "Sam"].map((name, i) => '<row r="' + (i + 1) + '"><c r="A' + (i + 1) + '" t="inlineStr"><is><t>' + name + "</t></is></c></row>").join("")}</sheetData></worksheet>`,
  ),
});
test("Excel import, duplicate confirmation, enable and disable, JSON backup and restore", async ({
  page: p,
}) => {
  const button = (name) => p.getByRole("button", { name, exact: true });
  await p.goto("/");
  await button("Manage Participants").click();
  await button("Add Participants").click();
  await p.locator("input[type=file]").setInputFiles({
    name: "party.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(book),
  });
  await expect(p.locator("textarea")).toHaveValue("Sam\nBeth\nSam");
  const messages = [];
  p.on("dialog", (dlg) => {
    messages.push(dlg.message());
    dlg.accept(dlg.type() === "prompt" ? "RESET" : undefined);
  });
  await button("Add names").click();
  await expect(p.locator("tbody tr")).toHaveCount(3);
  expect(messages[0]).toContain("Duplicate");
  await button("Disable").first().click();
  await expect(p.getByText("Excluded")).toBeVisible();
  await p.getByRole("link", { name: "Settings" }).click();
  await expect(p.getByText("Ready for offline use")).toBeVisible();
  const saving = p.waitForEvent("download");
  await button("Download backup").click();
  const file = await (await saving).path();
  await button("Reset all data").click();
  await expect(p.getByText("Event data updated.")).toBeVisible();
  await p.locator('input[accept=".json"]').setInputFiles(file);
  await expect.poll(() => messages.length).toBe(3);
  await p.getByRole("link", { name: "Participants" }).click();
  await expect(p.locator("tbody tr")).toHaveCount(3);
  await button("Enable").click();
  await expect(p.getByText("Eligible", { exact: true })).toHaveCount(3);
});
