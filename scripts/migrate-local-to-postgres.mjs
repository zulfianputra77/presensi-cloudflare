/**
 * Migrasi Lengkap Data Lama (data/absensi-local-db.json) ke PostgreSQL
 * Memindahkan seluruh data secara utuh & aman (idempoten, anti-duplikat, bertransaksi SQL):
 *   1. users (Admin, Guru, Wakel)
 *   2. kelas
 *   3. siswa
 *   4. hari_libur
 *   5. konfigurasi (jadwal harian, jam masuk/pulang, mode absen)
 *   6. absensi (riwayat harian masuk/pulang/status)
 *   7. absensi_sholat
 *   8. log_notifikasi_wa
 *   9. pengajuan_izin (termasuk lampiran dokumenUrl & status review admin)
 *
 * Penggunaan:
 *   node scripts/migrate-local-to-postgres.mjs
 *   node scripts/migrate-local-to-postgres.mjs --file="E:\AbsensiSekolah\data\absensi-local-db.json"
 *   node scripts/migrate-local-to-postgres.mjs --reset-pg   (kosongkan PG dulu agar 100% identik dengan JSON)
 */

import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const envPath = path.resolve(ROOT, '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath, quiet: true });
} else {
  dotenv.config({ quiet: true });
}

const DEFAULT_SEED_KELAS = new Set(['VII A', 'VII B', 'VII C', 'VIII A', 'VIII B', 'IX A', 'IX B']);
const DEFAULT_SEED_NISN = new Set([
  '1234567890',
  '1234567891',
  '1234567892',
  '1234567893',
  '1234567894',
  '1234567895',
  '1234567896',
]);

function cleanConnectionString(raw) {
  if (!raw) return '';
  let str = raw.trim().replace(/^["']|["']$/g, '').replace(/[\r\n\t ]+/g, '');
  const match = str.match(/^(postgresql:\/\/[^:]+:)(.*)(@[^@]+:[0-9]+\/.*)$/);
  if (match) {
    str = `${match[1]}${match[2].replace(/@/g, '%40')}${match[3]}`;
  }
  return str;
}

function resolveJsonDbPath(args) {
  const fileArg = args.find((a) => a.startsWith('--file='));
  if (fileArg) {
    return path.resolve(fileArg.slice('--file='.length).replace(/^["']|["']$/g, ''));
  }

  for (const a of args) {
    if (!a.startsWith('--') && a.toLowerCase().endsWith('.json')) {
      return path.resolve(a);
    }
  }

  const candidates = [];
  if (process.env.LOCAL_DB_PATH) {
    candidates.push(path.resolve(ROOT, process.env.LOCAL_DB_PATH));
  }
  if (process.env.ABSENSI_DATA_DIR) {
    candidates.push(path.resolve(process.env.ABSENSI_DATA_DIR, 'absensi-local-db.json'));
  }
  candidates.push(path.resolve(ROOT, 'data', 'absensi-local-db.json'));
  candidates.push('C:\\Absensi-Sekolah\\data\\absensi-local-db.json');
  candidates.push('C:\\AbsensiSekolah\\data\\absensi-local-db.json');

  const userBase = process.env.LOCALAPPDATA || process.env.APPDATA || os.homedir();
  candidates.push(path.join(userBase, 'AbsensiSekolah', 'data', 'absensi-local-db.json'));

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function createPgPoolFromEnv() {
  const rawConn = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  const connectionString = cleanConnectionString(rawConn);
  const host = process.env.SQL_HOST;
  const user = process.env.SQL_USER || process.env.SQL_ADMIN_USER;
  const password = process.env.SQL_PASSWORD || process.env.SQL_ADMIN_PASSWORD;
  const database = process.env.SQL_DB_NAME;

  if (!connectionString && !(host && user && database)) {
    throw new Error(
      'Konfigurasi PostgreSQL belum ditemukan di file .env (isi SQL_HOST/SQL_USER/SQL_PASSWORD/SQL_DB_NAME atau DATABASE_URL).'
    );
  }

  const isCloud = Boolean(
    connectionString?.includes('supabase') ||
      host?.includes('supabase') ||
      process.env.SQL_SSL === 'true'
  );
  const ssl = isCloud ? { rejectUnauthorized: false } : false;

  if (connectionString) {
    return new Pool({ connectionString, ssl, connectionTimeoutMillis: 10000 });
  }
  return new Pool({
    host,
    user,
    password,
    database,
    port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
    ssl,
    connectionTimeoutMillis: 10000,
  });
}

async function ensureTablesExist(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      nama TEXT,
      kelas TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS siswa (
      id SERIAL PRIMARY KEY,
      nisn TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      jenis_kelamin TEXT,
      tanggal_lahir TEXT,
      agama TEXT,
      nama_ayah TEXT,
      nama_ibu TEXT,
      no_hp TEXT,
      kelas TEXT NOT NULL,
      alamat TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS kelas (
      id SERIAL PRIMARY KEY,
      nama TEXT NOT NULL UNIQUE,
      urutan INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS absensi (
      id SERIAL PRIMARY KEY,
      tanggal TEXT NOT NULL,
      nisn TEXT NOT NULL,
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL,
      jam_datang TEXT DEFAULT '',
      jam_pulang TEXT DEFAULT '',
      keterangan TEXT DEFAULT '',
      status TEXT NOT NULL,
      jam_sholat TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS absensi_sholat (
      id SERIAL PRIMARY KEY,
      tanggal TEXT NOT NULL,
      nisn TEXT NOT NULL,
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL,
      waktu_sholat TEXT NOT NULL,
      status TEXT NOT NULL,
      keterangan TEXT DEFAULT '',
      input_oleh TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS hari_libur (
      id SERIAL PRIMARY KEY,
      tanggal TEXT NOT NULL UNIQUE,
      keterangan TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS konfigurasi (
      id SERIAL PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      value TEXT NOT NULL,
      keterangan TEXT
    );
    CREATE TABLE IF NOT EXISTS log_notifikasi_wa (
      id SERIAL PRIMARY KEY,
      waktu_dikirim TEXT NOT NULL,
      tanggal_absensi TEXT NOT NULL,
      nisn TEXT NOT NULL,
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Sudah Dikirim',
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id SERIAL PRIMARY KEY,
      token TEXT NOT NULL UNIQUE,
      identifier TEXT NOT NULL,
      role TEXT NOT NULL,
      nama TEXT,
      kelas TEXT,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS pengajuan_izin (
      id SERIAL PRIMARY KEY,
      nisn TEXT NOT NULL,
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL,
      jenis TEXT NOT NULL,
      tanggal_mulai TEXT NOT NULL,
      tanggal_selesai TEXT NOT NULL,
      keterangan TEXT NOT NULL,
      dokumen_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Menunggu Persetujuan',
      catatan_admin TEXT DEFAULT '',
      reviewed_at TEXT DEFAULT '',
      reviewed_by TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);
}

export async function migrateLocalJsonToPostgres(options = {}) {
  const args = options.args || process.argv.slice(2);
  const resetPg = options.resetPg ?? args.includes('--reset-pg');
  const keepSeed = options.keepSeed ?? args.includes('--keep-seed');
  const jsonPath = options.jsonPath ? path.resolve(options.jsonPath) : resolveJsonDbPath(args);

  if (!fs.existsSync(jsonPath)) {
    throw new Error(`File database lokal tidak ditemukan di: ${jsonPath}`);
  }

  const rawJson = fs.readFileSync(jsonPath, 'utf-8');
  const data = JSON.parse(rawJson);

  const users = Array.isArray(data.users) ? data.users : [];
  const kelas = Array.isArray(data.kelas) ? data.kelas : [];
  const siswa = Array.isArray(data.siswa) ? data.siswa : [];
  const hariLibur = Array.isArray(data.hariLibur) ? data.hariLibur : [];
  const config = data.config && typeof data.config === 'object' ? data.config : {};
  const absensi = Array.isArray(data.absensi) ? data.absensi : [];
  const absensiSholat = Array.isArray(data.absensiSholat) ? data.absensiSholat : [];
  const logWa = Array.isArray(data.logWa) ? data.logWa : [];
  const pengajuanIzin = Array.isArray(data.pengajuanIzin) ? data.pengajuanIzin : [];

  const pool = options.pool || createPgPoolFromEnv();
  const client = await pool.connect();

  const summary = {
    jsonPath,
    users: 0,
    kelas: 0,
    siswa: 0,
    hariLibur: 0,
    config: 0,
    absensiInserted: 0,
    absensiUpdated: 0,
    sholatInserted: 0,
    sholatUpdated: 0,
    logWaInserted: 0,
    izinInserted: 0,
    izinUpdated: 0,
    cleanedDummyKelas: 0,
    cleanedDummySiswa: 0,
  };

  try {
    await ensureTablesExist(client);
    await client.query('BEGIN');

    if (resetPg) {
      await client.query(
        'TRUNCATE TABLE users, kelas, siswa, hari_libur, konfigurasi, absensi, absensi_sholat, log_notifikasi_wa, pengajuan_izin RESTART IDENTITY'
      );
    } else if (!keepSeed) {
      // Hapus data contoh bawaan PostgreSQL jika data contoh tersebut memang sudah dihapus di JSON lama
      const jsonKelasNames = new Set(kelas.map((k) => String(k.nama || '').trim()));
      for (const seedKelas of DEFAULT_SEED_KELAS) {
        if (!jsonKelasNames.has(seedKelas)) {
          const del = await client.query('DELETE FROM kelas WHERE nama = $1', [seedKelas]);
          summary.cleanedDummyKelas += del.rowCount || 0;
        }
      }

      const jsonNisnSet = new Set(siswa.map((s) => String(s.nisn || '').replace(/'/g, '').trim()));
      for (const seedNisn of DEFAULT_SEED_NISN) {
        if (!jsonNisnSet.has(seedNisn)) {
          const del = await client.query('DELETE FROM siswa WHERE nisn = $1', [seedNisn]);
          summary.cleanedDummySiswa += del.rowCount || 0;
        }
      }
    }

    // 1. Users (admin / guru / wakel)
    for (const u of users) {
      if (!u?.username) continue;
      await client.query(
        `INSERT INTO users (username, password, role, nama, kelas)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (username) DO UPDATE SET
           password = EXCLUDED.password,
           role = EXCLUDED.role,
           nama = EXCLUDED.nama,
           kelas = EXCLUDED.kelas`,
        [String(u.username), String(u.password || '123456'), String(u.role || 'guru'), String(u.nama || u.username), String(u.kelas || '')]
      );
      summary.users++;
    }

    // 2. Kelas
    for (let i = 0; i < kelas.length; i++) {
      const k = kelas[i];
      const namaKelas = String(k?.nama || '').trim();
      if (!namaKelas) continue;
      const urutan = typeof k.urutan === 'number' ? k.urutan : i + 1;
      await client.query(
        `INSERT INTO kelas (nama, urutan)
         VALUES ($1, $2)
         ON CONFLICT (nama) DO UPDATE SET urutan = EXCLUDED.urutan`,
        [namaKelas, urutan]
      );
      summary.kelas++;
    }

    // 3. Siswa
    for (const s of siswa) {
      const cleanNisn = String(s?.nisn || '').replace(/'/g, '').trim();
      if (!cleanNisn || !s?.nama) continue;
      await client.query(
        `INSERT INTO siswa (nisn, nama, jenis_kelamin, tanggal_lahir, agama, nama_ayah, nama_ibu, no_hp, kelas, alamat)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (nisn) DO UPDATE SET
           nama = EXCLUDED.nama,
           jenis_kelamin = EXCLUDED.jenis_kelamin,
           tanggal_lahir = EXCLUDED.tanggal_lahir,
           agama = EXCLUDED.agama,
           nama_ayah = EXCLUDED.nama_ayah,
           nama_ibu = EXCLUDED.nama_ibu,
           no_hp = EXCLUDED.no_hp,
           kelas = EXCLUDED.kelas,
           alamat = EXCLUDED.alamat`,
        [
          cleanNisn,
          String(s.nama),
          String(s.jenisKelamin || ''),
          String(s.tanggalLahir || ''),
          String(s.agama || ''),
          String(s.namaAyah || ''),
          String(s.namaIbu || ''),
          String(s.noHp || ''),
          String(s.kelas || ''),
          String(s.alamat || ''),
        ]
      );
      summary.siswa++;
    }

    // 4. Hari Libur
    for (const h of hariLibur) {
      if (!h?.tanggal) continue;
      await client.query(
        `INSERT INTO hari_libur (tanggal, keterangan)
         VALUES ($1, $2)
         ON CONFLICT (tanggal) DO UPDATE SET keterangan = EXCLUDED.keterangan`,
        [String(h.tanggal), String(h.keterangan || 'Hari Libur')]
      );
      summary.hariLibur++;
    }

    // 5. Konfigurasi
    for (const [key, val] of Object.entries(config)) {
      await client.query(
        `INSERT INTO konfigurasi (key, value)
         VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [String(key), String(val ?? '')]
      );
      summary.config++;
    }
    await client.query(
      `INSERT INTO konfigurasi (key, value) VALUES ('seed_completed', 'true')
       ON CONFLICT (key) DO UPDATE SET value = 'true'`
    );

    // 6. Absensi Harian (anti-duplikat berdasarkan tanggal + nisn)
    for (const a of absensi) {
      const tanggal = String(a?.tanggal || '').trim();
      const nisn = String(a?.nisn || '').replace(/'/g, '').trim();
      if (!tanggal || !nisn) continue;

      const existing = await client.query(
        'SELECT id FROM absensi WHERE tanggal = $1 AND nisn = $2 LIMIT 1',
        [tanggal, nisn]
      );

      if (existing.rows.length > 0) {
        await client.query(
          `UPDATE absensi
           SET nama = $1, kelas = $2, jam_datang = $3, jam_pulang = $4, keterangan = $5, status = $6, jam_sholat = $7
           WHERE id = $8`,
          [
            String(a.nama || ''),
            String(a.kelas || ''),
            String(a.jamDatang || ''),
            String(a.jamPulang || ''),
            String(a.keterangan || ''),
            String(a.status || 'Hadir'),
            String(a.jamSholat || ''),
            existing.rows[0].id,
          ]
        );
        summary.absensiUpdated++;
      } else {
        await client.query(
          `INSERT INTO absensi (tanggal, nisn, nama, kelas, jam_datang, jam_pulang, keterangan, status, jam_sholat)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            tanggal,
            nisn,
            String(a.nama || ''),
            String(a.kelas || ''),
            String(a.jamDatang || ''),
            String(a.jamPulang || ''),
            String(a.keterangan || ''),
            String(a.status || 'Hadir'),
            String(a.jamSholat || ''),
          ]
        );
        summary.absensiInserted++;
      }
    }

    // 7. Absensi Sholat (anti-duplikat berdasarkan tanggal + nisn + waktu_sholat)
    for (const sh of absensiSholat) {
      const tanggal = String(sh?.tanggal || '').trim();
      const nisn = String(sh?.nisn || '').replace(/'/g, '').trim();
      const waktu = String(sh?.waktuSholat || '').trim();
      if (!tanggal || !nisn || !waktu) continue;

      const existing = await client.query(
        'SELECT id FROM absensi_sholat WHERE tanggal = $1 AND nisn = $2 AND waktu_sholat = $3 LIMIT 1',
        [tanggal, nisn, waktu]
      );

      if (existing.rows.length > 0) {
        await client.query(
          `UPDATE absensi_sholat
           SET nama = $1, kelas = $2, status = $3, keterangan = $4, input_oleh = $5
           WHERE id = $6`,
          [
            String(sh.nama || ''),
            String(sh.kelas || ''),
            String(sh.status || 'Hadir'),
            String(sh.keterangan || ''),
            String(sh.inputOleh || 'Guru'),
            existing.rows[0].id,
          ]
        );
        summary.sholatUpdated++;
      } else {
        await client.query(
          `INSERT INTO absensi_sholat (tanggal, nisn, nama, kelas, waktu_sholat, status, keterangan, input_oleh)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            tanggal,
            nisn,
            String(sh.nama || ''),
            String(sh.kelas || ''),
            waktu,
            String(sh.status || 'Hadir'),
            String(sh.keterangan || ''),
            String(sh.inputOleh || 'Guru'),
          ]
        );
        summary.sholatInserted++;
      }
    }

    // 8. Log Notifikasi WA
    for (const l of logWa) {
      const nisn = String(l?.nisn || '').replace(/'/g, '').trim();
      const tglAbsen = String(l?.tanggalAbsensi || '').trim();
      const waktuKirim = String(l?.waktuDikirim || '').trim();
      if (!nisn || !tglAbsen) continue;

      const existing = await client.query(
        'SELECT id FROM log_notifikasi_wa WHERE tanggal_absensi = $1 AND nisn = $2 AND waktu_dikirim = $3 LIMIT 1',
        [tglAbsen, nisn, waktuKirim]
      );

      if (existing.rows.length === 0) {
        await client.query(
          `INSERT INTO log_notifikasi_wa (waktu_dikirim, tanggal_absensi, nisn, nama, kelas, status)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            waktuKirim,
            tglAbsen,
            nisn,
            String(l.nama || ''),
            String(l.kelas || ''),
            String(l.status || 'Sudah Dikirim'),
          ]
        );
        summary.logWaInserted++;
      }
    }

    // 9. Pengajuan Izin & Sakit
    for (const p of pengajuanIzin) {
      const nisn = String(p?.nisn || '').replace(/'/g, '').trim();
      const jenis = String(p?.jenis || '').trim();
      const tglMulai = String(p?.tanggalMulai || '').trim();
      const tglSelesai = String(p?.tanggalSelesai || '').trim();
      const ket = String(p?.keterangan || '');
      if (!nisn || !tglMulai || !tglSelesai) continue;

      const existing = await client.query(
        `SELECT id FROM pengajuan_izin
         WHERE nisn = $1 AND jenis = $2 AND tanggal_mulai = $3 AND tanggal_selesai = $4 AND keterangan = $5
         LIMIT 1`,
        [nisn, jenis, tglMulai, tglSelesai, ket]
      );

      if (existing.rows.length > 0) {
        await client.query(
          `UPDATE pengajuan_izin
           SET nama = $1, kelas = $2, dokumen_url = $3, status = $4, catatan_admin = $5, reviewed_at = $6, reviewed_by = $7
           WHERE id = $8`,
          [
            String(p.nama || ''),
            String(p.kelas || ''),
            String(p.dokumenUrl || ''),
            String(p.status || 'Menunggu Persetujuan'),
            String(p.catatanAdmin || ''),
            String(p.reviewedAt || ''),
            String(p.reviewedBy || ''),
            existing.rows[0].id,
          ]
        );
        summary.izinUpdated++;
      } else {
        await client.query(
          `INSERT INTO pengajuan_izin
             (nisn, nama, kelas, jenis, tanggal_mulai, tanggal_selesai, keterangan, dokumen_url, status, catatan_admin, reviewed_at, reviewed_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            nisn,
            String(p.nama || ''),
            String(p.kelas || ''),
            jenis || 'Izin',
            tglMulai,
            tglSelesai,
            ket,
            String(p.dokumenUrl || ''),
            String(p.status || 'Menunggu Persetujuan'),
            String(p.catatanAdmin || ''),
            String(p.reviewedAt || ''),
            String(p.reviewedBy || ''),
          ]
        );
        summary.izinInserted++;
      }
    }

    await client.query('COMMIT');
    return summary;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    if (!options.pool) {
      await pool.end();
    }
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  migrateLocalJsonToPostgres()
    .then((res) => {
      console.log('');
      console.log('==============================================================');
      console.log('  MIGRASI DATA LOCAL JSON -> POSTGRESQL BERHASIL!');
      console.log('==============================================================');
      console.log(`  Sumber File JSON   : ${res.jsonPath}`);
      console.log(`  Users / Guru       : ${res.users} akun dipindahkan`);
      console.log(`  Data Kelas         : ${res.kelas} kelas dipindahkan`);
      console.log(`  Data Siswa         : ${res.siswa} siswa dipindahkan`);
      console.log(`  Hari Libur         : ${res.hariLibur} tanggal`);
      console.log(`  Konfigurasi Jadwal : ${res.config} pengaturan`);
      console.log(`  Absensi Harian     : +${res.absensiInserted} baru, ${res.absensiUpdated} diperbarui`);
      console.log(`  Absensi Sholat     : +${res.sholatInserted} baru, ${res.sholatUpdated} diperbarui`);
      console.log(`  Log Notifikasi WA  : +${res.logWaInserted} catatan`);
      console.log(`  Pengajuan Izin     : +${res.izinInserted} baru, ${res.izinUpdated} diperbarui`);
      if (res.cleanedDummyKelas > 0 || res.cleanedDummySiswa > 0) {
        console.log(
          `  Pembersihan Seed   : ${res.cleanedDummyKelas} kelas contoh & ${res.cleanedDummySiswa} siswa contoh dihapus`
        );
      }
      console.log('==============================================================');
      console.log('  Silakan refresh browser (F5) untuk melihat seluruh data lama.');
      console.log('');
    })
    .catch((err) => {
      console.error('');
      console.error('[ERROR] Migrasi data gagal:', err?.message || err);
      console.error('Database PostgreSQL tidak diubah (otomatis di-rollback agar aman).');
      process.exit(1);
    });
}
