import React, { useState, useEffect, useRef } from 'react';
import {
  Building2,
  Save,
  Upload,
  Trash2,
  School,
  Lock,
  CheckCircle,
  MapPin,
  Phone,
  Mail,
  Globe,
  UserCheck,
  Hash,
  Sparkles,
  QrCode,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import {
  DEFAULT_SCHOOL_PROFILE,
  PERMANENT_COPYRIGHT,
  type SchoolProfile,
} from '../constants/copyright.ts';

interface PengaturanSekolahViewProps {
  schoolProfile: SchoolProfile;
  onSaved: (updated: SchoolProfile) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export default function PengaturanSekolahView({
  schoolProfile,
  onSaved,
  showToast,
}: PengaturanSekolahViewProps) {
  const [form, setForm] = useState<SchoolProfile>({ ...DEFAULT_SCHOOL_PROFILE, ...schoolProfile });
  const [saving, setSaving] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm({ ...DEFAULT_SCHOOL_PROFILE, ...schoolProfile });
  }, [schoolProfile]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('File logo harus berupa gambar (PNG, JPG, WebP).', 'error');
      return;
    }

    if (file.size > 500 * 1024) {
      showToast('Ukuran logo maksimal 500 KB agar database tetap ringan.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setForm((prev) => ({ ...prev, school_logo: dataUrl }));
      showToast('Logo sekolah siap disimpan!', 'info');
    };
    reader.onerror = () => {
      showToast('Gagal membaca file logo.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleClearLogo = () => {
    setForm((prev) => ({ ...prev, school_logo: '' }));
    if (logoInputRef.current) {
      logoInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.school_name.trim();
    if (!trimmedName) {
      showToast('Nama sekolah tidak boleh kosong.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: SchoolProfile = {
        ...form,
        school_name: trimmedName,
        school_npsn: form.school_npsn.trim(),
        school_jenjang: form.school_jenjang.trim() || 'SMP / MTs',
        school_address: form.school_address.trim(),
        school_phone: form.school_phone.trim(),
        school_email: form.school_email.trim(),
        school_website: form.school_website.trim(),
        school_headmaster: form.school_headmaster.trim(),
        school_headmaster_nip: form.school_headmaster_nip.trim(),
        school_logo: form.school_logo || '',
      };

      const res = await api.saveConfig(payload);
      if (res.success) {
        onSaved(payload);
        showToast('✓ Data identitas sekolah berhasil disimpan dan langsung diterapkan!', 'success');
      } else {
        showToast(res.message || 'Gagal menyimpan data sekolah.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Terjadi kesalahan saat menyimpan data sekolah.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-blue-900 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/15 text-indigo-100 mb-2">
            Profil Instansi & Multi-Sekolah
          </span>
          <h2 className="text-xl md:text-2xl font-black flex items-center gap-2.5">
            <Building2 className="w-6 h-6 text-sky-300" />
            <span>Pengaturan Data Sekolah</span>
          </h2>
          <p className="text-xs text-indigo-100 mt-1 max-w-2xl leading-relaxed">
            Sesuaikan nama sekolah, NPSN, alamat, kepala sekolah, dan logo instansi agar aplikasi ini dapat dipakai di sekolah mana pun. Perubahan langsung tampil di Halaman Login, Header Aplikasi, Kiosk Scanner, dan Kartu Pelajar PDF.
          </p>
        </div>

        <div className="bg-black/25 border border-white/15 rounded-2xl px-4 py-3 text-xs shrink-0 max-w-xs">
          <div className="flex items-center gap-1.5 text-amber-300 font-bold mb-1">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Copyright Sistem Terkunci Permanen</span>
          </div>
          <p className="text-[11px] text-indigo-100 leading-snug select-none">
            {PERMANENT_COPYRIGHT}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Form Data Sekolah */}
        <form onSubmit={handleSubmit} className="xl:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-sm text-slate-800">Identitas Resmi Sekolah</h3>
              <p className="text-[11px] text-slate-400">Tersimpan langsung ke database aktif (PostgreSQL / Lokal / Turso)</p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-200 transition flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Data Sekolah'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Nama Sekolah <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.school_name}
                onChange={(e) => setForm({ ...form, school_name: e.target.value })}
                placeholder="Contoh: SMP NEGERI 004 JAMBI"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Hash className="w-3.5 h-3.5 text-slate-400" /> NPSN
              </label>
              <input
                type="text"
                value={form.school_npsn}
                onChange={(e) => setForm({ ...form, school_npsn: e.target.value })}
                placeholder="Contoh: 105046xx"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Jenjang Pendidikan
              </label>
              <select
                value={form.school_jenjang}
                onChange={(e) => setForm({ ...form, school_jenjang: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                <option value="SD / MI">SD / MI</option>
                <option value="SMP / MTs">SMP / MTs</option>
                <option value="SMA / MA">SMA / MA</option>
                <option value="SMK / MAK">SMK / MAK</option>
                <option value="SLB / Lainnya">SLB / Lainnya</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" /> Alamat Lengkap Sekolah
              </label>
              <textarea
                rows={2}
                value={form.school_address}
                onChange={(e) => setForm({ ...form, school_address: e.target.value })}
                placeholder="Contoh: Jl. ... Kec. ..., Kota / Kab. ..., Provinsi ..."
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" /> Nama Kepala Sekolah
              </label>
              <input
                type="text"
                value={form.school_headmaster}
                onChange={(e) => setForm({ ...form, school_headmaster: e.target.value })}
                placeholder="Nama lengkap beserta gelar"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                NIP Kepala Sekolah
              </label>
              <input
                type="text"
                value={form.school_headmaster_nip}
                onChange={(e) => setForm({ ...form, school_headmaster_nip: e.target.value })}
                placeholder="Contoh: 1970xxxxxxxxxxxxxx"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" /> Nomor Telepon Sekolah
              </label>
              <input
                type="text"
                value={form.school_phone}
                onChange={(e) => setForm({ ...form, school_phone: e.target.value })}
                placeholder="Contoh: (0741) xxxxxx"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" /> Email Sekolah
              </label>
              <input
                type="email"
                value={form.school_email}
                onChange={(e) => setForm({ ...form, school_email: e.target.value })}
                placeholder="Contoh: info@sekolah.sch.id"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-slate-400" /> Website Sekolah
              </label>
              <input
                type="text"
                value={form.school_website}
                onChange={(e) => setForm({ ...form, school_website: e.target.value })}
                placeholder="Contoh: https://smpn4jambi.sch.id"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            {/* Upload Logo */}
            <div className="md:col-span-2 pt-2 border-t border-slate-100">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                Logo Sekolah (Opsional — Maks. 500 KB)
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {form.school_logo ? (
                    <img src={form.school_logo} alt="Logo Sekolah" className="w-full h-full object-contain p-1" />
                  ) : (
                    <School className="w-7 h-7 text-slate-400" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{form.school_logo ? 'Ganti Logo' : 'Upload Logo Sekolah'}</span>
                  </button>
                  {form.school_logo && (
                    <button
                      type="button"
                      onClick={handleClearLogo}
                      className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Logo</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-400">
              Data ini dapat diubah kapan saja oleh Admin tanpa menghapus data absensi siswa.
            </p>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-md transition flex items-center gap-2 cursor-pointer shrink-0"
            >
              <CheckCircle className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
            </button>
          </div>
        </form>

        {/* Live Preview Panel */}
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <h3 className="font-extrabold text-sm text-slate-800">Pratinjau Tampilan Sekolah</h3>
            </div>

            {/* Preview Sidebar / Login Badge */}
            <div className="rounded-2xl bg-[rgb(26,25,103)] p-4 text-white space-y-3 shadow-md">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                  {form.school_logo ? (
                    <img src={form.school_logo} alt="Preview Logo" className="w-full h-full object-contain p-1" />
                  ) : (
                    <School className="w-5 h-5 text-indigo-200" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold tracking-wide text-white truncate">
                    {form.school_name || 'NAMA SEKOLAH'}
                  </p>
                  <p className="text-[10px] text-indigo-300 truncate">
                    {form.school_jenjang || 'SMP / MTs'}{form.school_npsn ? ` • NPSN ${form.school_npsn}` : ''}
                  </p>
                </div>
              </div>
              {form.school_address && (
                <p className="text-[10px] text-indigo-200/80 border-t border-white/10 pt-2 leading-relaxed">
                  {form.school_address}
                </p>
              )}
            </div>

            {/* Preview Kartu Pelajar */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="bg-[rgb(26,25,103)] p-3 text-white text-center">
                <p className="text-[11px] font-black tracking-wide">KARTU ABSENSI DIGITAL</p>
                <p className="text-[9px] text-indigo-200 uppercase tracking-wider truncate">
                  {form.school_name || 'NAMA SEKOLAH'}
                </p>
              </div>
              <div className="p-4 bg-slate-50 flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <QrCode className="w-8 h-8 text-slate-700" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">Contoh Nama Siswa</p>
                  <p className="text-[10px] font-mono text-indigo-600 font-bold">NISN: 1234567890</p>
                  <p className="text-[10px] text-slate-500">Kelas VII A</p>
                </div>
              </div>
            </div>

            {/* Permanent Copyright Info Box */}
            <div className="rounded-2xl bg-slate-900 text-slate-200 p-4 border border-slate-800 space-y-1.5 select-none">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-400">
                <Lock className="w-3.5 h-3.5" />
                <span>Hak Cipta Permanen (Tidak Dapat Diubah)</span>
              </div>
              <p className="text-[11px] font-semibold text-white">
                {PERMANENT_COPYRIGHT}
              </p>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Teks copyright ini tetap tampil permanen pada Halaman Login dan Header seluruh menu semua role user meskipun nama sekolah diubah.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
