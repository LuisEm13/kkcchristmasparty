import sharp from "sharp";
await sharp("kkc logo.png")
  .extract({ left: 475, top: 528, width: 940, height: 548 })
  .resize(250)
  .toFile("public/kkc.webp");
for (const f of ["scene", "hero"])
  await sharp("artwork/" + f + ".png")
    .webp({ quality: 90 })
    .toFile("public/" + f + ".webp");
await sharp("artwork/trophy.png").resize(400).toFile("public/trophy.webp");
