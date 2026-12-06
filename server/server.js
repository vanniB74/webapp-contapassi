/* Contapassi PWA — Backend (Fase 7) — vedere file completo nel repo */
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { randomBytes, pbkdf2Sync, createHash, randomUUID, timingSafeEqual } from "node:crypto";
// ... (il file completo è nel repo: serve PWA statica + API setup/login/OTP/console/content/Guardian)
