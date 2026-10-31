import assert from "node:assert/strict";
import { test } from "node:test";
import { isUploadName, newUploadName, sniffImage } from "./uploads.ts";

const bytes = (...xs: number[]) => Uint8Array.from([...xs, ...new Array(16).fill(0)]);

test("sniffImage: real formats by magic number", () => {
  assert.equal(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0)), "jpeg");
  assert.equal(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "png");
  assert.equal(sniffImage(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0, 0])), "webp");
});

test("sniffImage: svg, gif, html, php and empty files are refused", () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  for (const s of ["<svg xmlns='http://www.w3.org/2000/svg'></svg>", "GIF89a....", "<html><script>alert(1)</script>", "<?php system($_GET[0]); ?>"])
    assert.equal(sniffImage(enc(s)), null);
  assert.equal(sniffImage(new Uint8Array()), null);
  assert.equal(sniffImage(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45])), null); // RIFF but WAVE
});

test("upload names: ours are accepted, anything path-like is not", () => {
  assert.ok(isUploadName(newUploadName()));
  for (const bad of ["../etc/passwd", "..%2f..%2fsecret.webp", "a.webp", "/abs.webp", "3f2b6c1e-0000-4000-8000-000000000000.php",
    "3f2b6c1e-0000-4000-8000-000000000000.webp/../x", "3f2b6c1e-0000-4000-8000-000000000000.webp\n", ""])
    assert.equal(isUploadName(bad), false, bad);
});
