import { useEffect, useState } from 'react';
import api from '@/lib/api';
import Layout from '@/components/layout';

interface EmailConfig { id: number; name: string; host: string; from_email: string; is_active: boolean; }

export default function ForgotPasswordEmailConfigPage() {
  const [configs, setConfigs] = useState<EmailConfig[]>([]);
  const [emailConfigId, setEmailConfigId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/report-mailer/email-configs'),
      api.get('/auth/forgot-password-config'),
    ]).then(([emailRes, settingRes]) => {
      setConfigs((emailRes.data.data ?? []).filter((cfg: EmailConfig) => cfg.is_active));
      const selected = settingRes.data.data?.email_config_id;
      if (selected) setEmailConfigId(String(selected));
    }).catch(() => setError('Gagal memuat konfigurasi email.')).finally(() => setLoading(false));
  }, []);

  const save = async () => {
    if (!emailConfigId) { setError('Pilih konfigurasi email terlebih dahulu.'); return; }
    setSaving(true); setError(''); setMessage('');
    try {
      const res = await api.put('/auth/forgot-password-config', { email_config_id: Number(emailConfigId) });
      if (res.data?.success) setMessage('Email pengirim untuk forgot password berhasil disimpan.');
      else setError(res.data?.message || 'Gagal menyimpan konfigurasi.');
    } catch { setError('Gagal menyimpan konfigurasi.'); }
    finally { setSaving(false); }
  };

  return (
    <Layout title="Utilities" subTitle="Forgot Password Email" description="Pilih akun email yang akan mengirim instruksi reset password">
      <div className="p-6 max-w-3xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-gray-800">Email Forgot Password</h1>
          <p className="mt-1 text-sm text-gray-500">Pilih konfigurasi SMTP aktif yang akan digunakan saat fitur reset password mengirim email.</p>
        </div>
        {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {message && <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{message}</div>}
        <section className="rounded-xl border border-gray-200 bg-white p-5">
          <label htmlFor="forgot-email-config" className="mb-2 block text-sm font-medium text-gray-700">Konfigurasi email pengirim</label>
          <select id="forgot-email-config" value={emailConfigId} onChange={(e) => setEmailConfigId(e.target.value)} disabled={loading || configs.length === 0} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">{loading ? 'Memuat konfigurasi...' : configs.length ? 'Pilih konfigurasi email' : 'Belum ada konfigurasi email aktif'}</option>
            {configs.map((cfg) => <option key={cfg.id} value={cfg.id}>{cfg.name} — {cfg.from_email} ({cfg.host})</option>)}
          </select>
          {!loading && configs.length === 0 && <p className="mt-2 text-xs text-amber-700">Tambahkan dan aktifkan konfigurasi SMTP di menu Email Configuration terlebih dahulu.</p>}
          <div className="mt-5 flex justify-end">
            <button onClick={save} disabled={saving || loading || !emailConfigId} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan konfigurasi'}</button>
          </div>
        </section>
      </div>
    </Layout>
  );
}
