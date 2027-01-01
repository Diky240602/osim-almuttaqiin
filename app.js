// =========================================================================
// LOGIKA UTAMA - OSIM MTs Al-Muttaqiin (Standalone PWA)
// =========================================================================

// --- HELPER: Toast Notifikasi ---
function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  if (!el) return alert(msg);
  el.textContent = msg;
  el.className = `fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl text-white text-sm font-medium shadow-xl transition-all duration-300 ${
    type === 'error' ? 'bg-rose-600' : type === 'info' ? 'bg-teal-700' : 'bg-emerald-600'
  }`;
  el.classList.remove('hidden', 'opacity-0');
  setTimeout(() => {
    el.classList.add('opacity-0');
    setTimeout(() => el.classList.add('hidden'), 300);
  }, 3200);
}

// --- HELPER: Upload File ke Supabase Storage ---
async function uploadAsset(file, folder = 'uploads') {
  if (!file) return null;
  const ext = file.name.split('.').pop();
  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${ext}`;
  const { error } = await db.storage.from('osim-assets').upload(fileName, file, { upsert: true });
  if (error) throw error;
  const { data } = db.storage.from('osim-assets').getPublicUrl(fileName);
  return data.publicUrl;
}

// --- HELPER: Render Navigasi View ---
function showView(viewId) {
  document.querySelectorAll('.app-view').forEach(v => v.classList.add('hidden'));
  const target = document.getElementById(viewId);
  if (target) target.classList.remove('hidden');
  window.scrollTo(0, 0);
}

// --- INISIALISASI SAAT HALAMAN DIMUAT ---
document.addEventListener('DOMContentLoaded', async () => {
  await loadPublicData();

  // 1. Cek apakah membuka dari scan QR Code (?verify=KODE_UNIK)
  const params = new URLSearchParams(window.location.search);
  const verifyCode = params.get('verify');
  if (verifyCode) {
    return handlePublicVerify(verifyCode);
  }

  // 2. Cek sesi login tersimpan di browser
  const savedUser = localStorage.getItem('osim_user');
  if (savedUser) {
    APP_STATE.user = JSON.parse(savedUser);
    routeByRole();
  } else {
    showView('view-auth');
  }
});

// --- LOAD PENGATURAN & PERIODE ---
async function loadPublicData() {
  const [setRes, perRes, annRes] = await Promise.all([
    db.from('osim_settings').select('*').eq('id', 1).maybeSingle(),
    db.from('osim_periods').select('*').order('created_at', { ascending: false }),
    db.from('osim_announcements').select('*').eq('is_active', true).order('created_at', { ascending: false })
  ]);

  if (setRes.data) APP_STATE.settings = setRes.data;
  if (perRes.data) {
    APP_STATE.periods = perRes.data;
    populatePeriodSelects();
  }
  if (annRes.data) APP_STATE.announcements = annRes.data;
}

function populatePeriodSelects() {
  const regSelect = document.getElementById('reg-periode');
  if (!regSelect) return;
  regSelect.innerHTML = APP_STATE.periods
    .map(p => `<option value="${p.id}" ${p.is_active ? 'selected' : ''}>Periode ${p.nama_periode}${p.is_active ? ' (Aktif)' : ''}</option>`)
    .join('');
}

// =========================================================================
// 1. VERIFIKASI QR CODE PUBLIK (?verify=ID_ANGGOTA)
// =========================================================================
async function handlePublicVerify(kode) {
  showView('view-verify');
  const box = document.getElementById('verify-content');
  box.innerHTML = `<div class="py-10 text-center text-teal-700 animate-pulse">Memverifikasi keaslian data...</div>`;

  const { data, error } = await db
    .from('osim_members')
    .select('*, osim_periods(nama_periode)')
    .eq('kode_unik', kode)
    .maybeSingle();

  if (error || !data) {
    box.innerHTML = `
      <div class="text-center py-8">
        <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center text-3xl font-bold">✕</div>
        <h2 class="text-xl font-bold text-slate-800">Data Tidak Ditemukan</h2>
        <p class="text-sm text-slate-500 mt-2">Kode <b>${kode}</b> tidak terdaftar di database OSIM MTs Al-Muttaqiin.</p>
        <a href="index.html" class="inline-block mt-6 px-5 py-2.5 bg-teal-700 text-white rounded-xl text-sm font-semibold">Kembali ke Beranda</a>
      </div>`;
    return;
  }

  const isSah = data.status_verifikasi === 'AKTIF';
  box.innerHTML = `
    <div class="text-center">
      <div class="w-20 h-20 mx-auto mb-3 rounded-full overflow-hidden border-4 ${isSah ? 'border-emerald-500' : 'border-amber-400'} bg-slate-100">
        ${data.foto_url ? `<img src="${data.foto_url}" class="w-full h-full object-cover">` : `<div class="w-full h-full flex items-center justify-center text-2xl font-bold text-teal-700">${data.nama_lengkap.charAt(0)}</div>`}
      </div>
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${isSah ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">
        ${isSah ? '✓ SAH / PENGURUS AKTIF' : '⏳ MENUNGGU VERIFIKASI'}
      </span>
      <h2 class="text-xl font-bold text-slate-800 mt-3">${data.nama_lengkap}</h2>
      <p class="text-teal-700 font-semibold">${data.jabatan}</p>
      <div class="mt-5 bg-slate-50 rounded-xl p-4 text-sm text-left space-y-2 border border-slate-100">
        <div class="flex justify-between"><span class="text-slate-500">ID Anggota</span><span class="font-mono font-semibold text-slate-800">${data.kode_unik}</span></div>
        <div class="flex justify-between"><span class="text-slate-500">Kelas</span><span class="font-semibold text-slate-800">${data.kelas || '-'}</span></div>
        <div class="flex justify-between"><span class="text-slate-500">Kategori</span><span class="font-semibold text-slate-800">${data.kategori_role}</span></div>
        <div class="flex justify-between"><span class="text-slate-500">Periode</span><span class="font-semibold text-slate-800">${data.osim_periods?.nama_periode || '-'}</span></div>
        <div class="flex justify-between"><span class="text-slate-500">Disetujui Pembina</span><span class="font-semibold ${isSah ? 'text-emerald-600' : 'text-amber-600'}">${isSah ? '✓ Disetujui' : 'Pending'}</span></div>
        <div class="flex justify-between"><span class="text-slate-500">Disahkan KAMAD</span><span class="font-semibold ${data.acc_sertifikat_kepsek ? 'text-emerald-600' : 'text-slate-400'}">${data.acc_sertifikat_kepsek ? '✓ Di-ACC KAMAD' : 'Belum ACC'}</span></div>
      </div>
      <a href="index.html" class="inline-block mt-6 w-full py-2.5 bg-teal-700 text-white rounded-xl text-sm font-semibold hover:bg-teal-800">Masuk ke Aplikasi</a>
    </div>`;
}

// =========================================================================
// 2. AUTENTIKASI (LOGIN & REGISTRASI MANDIRI)
// =========================================================================
function switchAuthTab(tab) {
  const loginForm = document.getElementById('form-login');
  const regForm = document.getElementById('form-register');
  const btnLogin = document.getElementById('tab-login');
  const btnReg = document.getElementById('tab-register');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    regForm.classList.add('hidden');
    btnLogin.className = 'flex-1 py-2.5 rounded-lg text-sm font-bold bg-white text-teal-800 shadow-sm transition';
    btnReg.className = 'flex-1 py-2.5 rounded-lg text-sm font-medium text-teal-100 hover:text-white transition';
  } else {
    loginForm.classList.add('hidden');
    regForm.classList.remove('hidden');
    btnReg.className = 'flex-1 py-2.5 rounded-lg text-sm font-bold bg-white text-teal-800 shadow-sm transition';
    btnLogin.className = 'flex-1 py-2.5 rounded-lg text-sm font-medium text-teal-100 hover:text-white transition';
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const pin = document.getElementById('login-pin').value.trim();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Memeriksa...';

  const { data, error } = await db.rpc('osim_login', { p_username: username, p_pin: pin });
  btn.disabled = false;
  btn.textContent = 'Masuk';

  if (error || !data || data.length === 0) {
    return showToast('Username atau PIN salah!', 'error');
  }

  APP_STATE.user = data[0];
  localStorage.setItem('osim_user', JSON.stringify(APP_STATE.user));
  showToast(`Selamat datang, ${APP_STATE.user.nama_lengkap}!`);
  routeByRole();
}

async function handleRegister(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Mendaftarkan...';

  try {
    const fileInput = document.getElementById('reg-foto');
    let fotoUrl = null;
    if (fileInput.files && fileInput.files[0]) {
      fotoUrl = await uploadAsset(fileInput.files[0], 'profil');
    }

    const payload = {
      p_username: document.getElementById('reg-username').value.trim(),
      p_pin: document.getElementById('reg-pin').value.trim(),
      p_nama_lengkap: document.getElementById('reg-nama').value.trim(),
      p_kelas: document.getElementById('reg-kelas').value.trim(),
      p_kategori_role: document.getElementById('reg-role').value,
      p_jabatan: document.getElementById('reg-jabatan').value.trim(),
      p_periode_id: document.getElementById('reg-periode').value,
      p_foto_url: fotoUrl
    };

    const { data, error } = await db.rpc('osim_register', payload);
    if (error) throw error;
    if (!data.success) {
      showToast(data.message, 'error');
    } else {
      showToast('Pendaftaran berhasil! Silakan login & tunggu ACC Pembina.');
      e.target.reset();
      switchAuthTab('login');
      document.getElementById('login-username').value = payload.p_username;
    }
  } catch (err) {
    showToast('Gagal mendaftar: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Daftar Sekarang';
  }
}

function handleLogout() {
  localStorage.removeItem('osim_user');
  APP_STATE.user = null;
  showView('view-auth');
  showToast('Anda telah keluar.', 'info');
}

function routeByRole() {
  const role = APP_STATE.user.kategori_role;
  if (role === 'ADMIN') {
    showView('view-admin');
    loadAdminDashboard();
  } else if (role === 'KEPSEK') {
    showView('view-kepsek');
    loadKepsekDashboard();
  } else {
    showView('view-member');
    loadMemberDashboard();
  }
}

// =========================================================================
// 3. DASHBOARD ADMIN / PEMBINA OSIM
// =========================================================================
async function loadAdminDashboard() {
  await loadPublicData();
  const { data: members } = await db
    .from('osim_members')
    .select('*, osim_periods(nama_periode)')
    .in('kategori_role', ['INTI', 'EO'])
    .order('created_at', { ascending: false });

  renderAdminMembers(members || []);
  renderAdminPeriods();
  renderAdminAnnouncements();
  fillAdminSettingsForm();
}

function switchAdminTab(tab) {
  document.querySelectorAll('.admin-tab-panel').forEach(p => p.classList.add('hidden'));
  document.getElementById(`admin-panel-${tab}`).classList.remove('hidden');
  document.querySelectorAll('.admin-tab-btn').forEach(b => {
    b.className = 'admin-tab-btn px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-slate-100 text-slate-600';
  });
  document.getElementById(`btn-admin-${tab}`).className = 'admin-tab-btn px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap bg-teal-700 text-white shadow';
}

function renderAdminMembers(list) {
  const container = document.getElementById('admin-members-list');
  const pendingCount = list.filter(m => m.status_verifikasi === 'PENDING').length;
  const activeCount = list.filter(m => m.status_verifikasi === 'AKTIF').length;

  document.getElementById('stat-pending').textContent = pendingCount;
  document.getElementById('stat-aktif').textContent = activeCount;

  if (list.length === 0) {
    container.innerHTML = `<p class="text-sm text-slate-400 text-center py-6">Belum ada pengurus yang mendaftar.</p>`;
    return;
  }

  container.innerHTML = list.map(m => `
    <div class="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 rounded-full overflow-hidden bg-teal-50 border border-teal-200 shrink-0">
          ${m.foto_url ? `<img src="${m.foto_url}" class="w-full h-full object-cover">` : `<div class="w-full h-full flex items-center justify-center font-bold text-teal-700">${m.nama_lengkap.charAt(0)}</div>`}
        </div>
        <div>
          <p class="font-bold text-slate-800 text-sm">${m.nama_lengkap} <span class="text-xs font-normal text-slate-500">(${m.kelas || '-'})</span></p>
          <p class="text-xs text-teal-700 font-medium">${m.jabatan} • ${m.kategori_role} • ${m.osim_periods?.nama_periode || '-'}</p>
          <p class="text-[11px] text-slate-500 font-mono mt-0.5">User: <b>${m.username}</b></p>
          <div class="flex gap-1.5 mt-1">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${m.status_verifikasi === 'AKTIF' ? 'bg-emerald-100 text-emerald-700' : m.status_verifikasi === 'PENDING' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}">${m.status_verifikasi}</span>
            ${m.acc_sertifikat_kepsek ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-700">ACC KAMAD</span>` : ''}
          </div>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        ${m.status_verifikasi !== 'AKTIF' ? `<button onclick="updateMemberStatus('${m.id}', 'AKTIF')" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">ACC Aktif</button>` : `<button onclick="updateMemberStatus('${m.id}', 'NONAKTIF')" class="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-semibold">Nonaktifkan</button>`}
        <button onclick="resetMemberPin('${m.id}', '${m.nama_lengkap.replace(/'/g, "\\'")}')" class="px-3 py-1.5 rounded-lg bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100">Reset PIN</button>
        <button onclick="deleteMember('${m.id}')" class="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100">Hapus</button>
      </div>
    </div>`).join('');
}

async function resetMemberPin(id, nama) {
  if (!confirm(`Reset PIN login untuk ${nama} menjadi 123456?`)) return;
  const { data, error } = await db.rpc('osim_reset_pin', { p_member_id: id, p_new_pin: '123456' });
  if (error) return showToast(error.message, 'error');
  showToast(data.message);
}

async function updateMemberStatus(id, status) {
  const { error } = await db.from('osim_members').update({ status_verifikasi: status }).eq('id', id);
  if (error) return showToast(error.message, 'error');
  showToast(`Status pengurus diubah ke ${status}`);
  loadAdminDashboard();
}

async function deleteMember(id) {
  if (!confirm('Hapus data pengurus ini secara permanen?')) return;
  const { error } = await db.from('osim_members').delete().eq('id', id);
  if (error) return showToast(error.message, 'error');
  showToast('Data pengurus dihapus.');
  loadAdminDashboard();
}

// --- Kelola Periode & Kode Klaim Sertifikat ---
function renderAdminPeriods() {
  const box = document.getElementById('admin-periods-list');
  box.innerHTML = APP_STATE.periods.map(p => `
    <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <p class="font-bold text-slate-800">Periode ${p.nama_periode}</p>
          <p class="text-xs text-slate-500">${p.is_active ? 'Periode Aktif Saat Ini' : 'Arsip Alumni'}</p>
        </div>
        <button onclick="togglePeriodActive('${p.id}', ${!p.is_active})" class="px-3 py-1 rounded-lg text-xs font-semibold ${p.is_active ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-600'}">
          ${p.is_active ? '★ Aktif' : 'Set Aktif'}
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
        <input id="kode-${p.id}" type="text" value="${p.kode_klaim_sertifikat || ''}" placeholder="Kode Klaim Sertifikat" class="flex-1 min-w-[140px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg uppercase font-mono">
        <button onclick="saveKodeKlaim('${p.id}', ${p.kode_klaim_aktif})" class="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold">Simpan Kode</button>
        <button onclick="toggleKodeKlaim('${p.id}', ${!p.kode_klaim_aktif})" class="px-3 py-1.5 rounded-lg text-xs font-semibold ${p.kode_klaim_aktif ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}">
          ${p.kode_klaim_aktif ? 'Kode: ON' : 'Kode: OFF'}
        </button>
      </div>
    </div>`).join('');
}

async function handleAddPeriod(e) {
  e.preventDefault();
  const nama = document.getElementById('new-period-name').value.trim();
  const kode = document.getElementById('new-period-kode').value.trim().toUpperCase();
  if (!nama) return;
  const { error } = await db.from('osim_periods').insert({ nama_periode: nama, kode_klaim_sertifikat: kode, is_active: true, kode_klaim_aktif: false });
  if (error) return showToast(error.message, 'error');
  showToast(`Periode ${nama} ditambahkan.`);
  e.target.reset();
  loadAdminDashboard();
}

async function saveKodeKlaim(id, currentState) {
  const val = document.getElementById(`kode-${id}`).value.trim().toUpperCase();
  const { error } = await db.from('osim_periods').update({ kode_klaim_sertifikat: val, kode_klaim_aktif: currentState }).eq('id', id);
  if (error) return showToast(error.message, 'error');
  showToast('Kode klaim diperbarui.');
  loadAdminDashboard();
}

async function toggleKodeKlaim(id, state) {
  const { error } = await db.from('osim_periods').update({ kode_klaim_aktif: state }).eq('id', id);
  if (error) return showToast(error.message, 'error');
  showToast(state ? 'Kode klaim diaktifkan!' : 'Kode klaim dinonaktifkan.');
  loadAdminDashboard();
}

async function togglePeriodActive(id, state) {
  const { error } = await db.from('osim_periods').update({ is_active: state }).eq('id', id);
  if (error) return showToast(error.message, 'error');
  loadAdminDashboard();
}

// --- Kelola Pengumuman ---
function renderAdminAnnouncements() {
  const box = document.getElementById('admin-announcements-list');
  box.innerHTML = APP_STATE.announcements.map(a => `
    <div class="bg-white border border-slate-200 rounded-xl p-3 flex justify-between items-start gap-3">
      <div>
        <p class="font-bold text-sm text-slate-800">${a.judul}</p>
        <p class="text-xs text-slate-600 mt-1">${a.isi}</p>
        ${a.tanggal_kegiatan ? `<p class="text-[11px] text-teal-700 font-semibold mt-1">📅 ${a.tanggal_kegiatan}</p>` : ''}
      </div>
      <button onclick="deleteAnnouncement('${a.id}')" class="text-xs text-rose-500 font-semibold">Hapus</button>
    </div>`).join('');
}

async function handleAddAnnouncement(e) {
  e.preventDefault();
  const payload = {
    judul: document.getElementById('ann-judul').value.trim(),
    isi: document.getElementById('ann-isi').value.trim(),
    tanggal_kegiatan: document.getElementById('ann-tgl').value || null
  };
  const { error } = await db.from('osim_announcements').insert(payload);
  if (error) return showToast(error.message, 'error');
  showToast('Pengumuman diterbitkan!');
  e.target.reset();
  loadAdminDashboard();
}

async function deleteAnnouncement(id) {
  await db.from('osim_announcements').delete().eq('id', id);
  loadAdminDashboard();
}

// --- Pengaturan Madrasah & Upload Aset ---
function fillAdminSettingsForm() {
  const s = APP_STATE.settings;
  if (!s) return;
  document.getElementById('set-madrasah').value = s.nama_madrasah || '';
  document.getElementById('set-yayasan').value = s.yayasan || '';
  document.getElementById('set-alamat').value = s.alamat || '';
  document.getElementById('set-kepsek').value = s.nama_kepsek || '';
  document.getElementById('set-pembina').value = s.nama_pembina || '';
}

async function handleSaveSettings(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Menyimpan...';

  try {
    const updateData = {
      nama_madrasah: document.getElementById('set-madrasah').value.trim(),
      yayasan: document.getElementById('set-yayasan').value.trim(),
      alamat: document.getElementById('set-alamat').value.trim(),
      nama_kepsek: document.getElementById('set-kepsek').value.trim(),
      nama_pembina: document.getElementById('set-pembina').value.trim(),
      updated_at: new Date().toISOString()
    };

    const fLogo = document.getElementById('set-logo').files[0];
    const fTtdK = document.getElementById('set-ttd-kepsek').files[0];
    const fTtdP = document.getElementById('set-ttd-pembina').files[0];
    if (fLogo) updateData.logo_url = await uploadAsset(fLogo, 'settings');
    if (fTtdK) updateData.ttd_kepsek_url = await uploadAsset(fTtdK, 'settings');
    if (fTtdP) updateData.ttd_pembina_url = await uploadAsset(fTtdP, 'settings');

    const { error } = await db.from('osim_settings').update(updateData).eq('id', 1);
    if (error) throw error;
    showToast('Pengaturan & aset madrasah tersimpan!');
    loadAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Simpan Pengaturan';
  }
}

// =========================================================================
// 4. DASHBOARD KEPALA MADRASAH (ACC SERTIFIKAT)
// =========================================================================
async function loadKepsekDashboard() {
  const { data } = await db
    .from('osim_members')
    .select('*, osim_periods(nama_periode)')
    .in('kategori_role', ['INTI', 'EO'])
    .eq('status_verifikasi', 'AKTIF')
    .order('created_at', { ascending: false });

  const list = data || [];
  const box = document.getElementById('kepsek-members-list');
  document.getElementById('kepsek-total-aktif').textContent = list.length;
  document.getElementById('kepsek-total-acc').textContent = list.filter(m => m.acc_sertifikat_kepsek).length;

  if (list.length === 0) {
    box.innerHTML = `<p class="text-sm text-slate-400 text-center py-6">Belum ada pengurus aktif yang diverifikasi Pembina.</p>`;
    return;
  }

  box.innerHTML = list.map(m => `
    <div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
      <div>
        <p class="font-bold text-slate-800 text-sm">${m.nama_lengkap}</p>
        <p class="text-xs text-teal-700">${m.jabatan} • Kelas ${m.kelas || '-'} • ${m.osim_periods?.nama_periode || '-'}</p>
      </div>
      <button onclick="kepsekToggleAcc('${m.id}', ${!m.acc_sertifikat_kepsek})" class="px-3.5 py-2 rounded-xl text-xs font-bold transition ${m.acc_sertifikat_kepsek ? 'bg-emerald-100 text-emerald-700' : 'bg-teal-700 text-white hover:bg-teal-800'}">
        ${m.acc_sertifikat_kepsek ? '✓ Sudah ACC' : 'ACC Sertifikat'}
      </button>
    </div>`).join('');
}

async function kepsekToggleAcc(id, state) {
  const { error } = await db.from('osim_members').update({ acc_sertifikat_kepsek: state }).eq('id', id);
  if (error) return showToast(error.message, 'error');
  showToast(state ? 'Sertifikat berhasil di-ACC!' : 'ACC dibatalkan.');
  loadKepsekDashboard();
}

async function kepsekAccAll() {
  if (!confirm('ACC sertifikat untuk SEMUA pengurus aktif sekaligus?')) return;
  const { error } = await db
    .from('osim_members')
    .update({ acc_sertifikat_kepsek: true })
    .in('kategori_role', ['INTI', 'EO'])
    .eq('status_verifikasi', 'AKTIF');
  if (error) return showToast(error.message, 'error');
  showToast('Seluruh pengurus aktif berhasil di-ACC!');
  loadKepsekDashboard();
}

// =========================================================================
// 5. DASHBOARD PENGURUS OSIM (E-KTA DIGITAL, SERTIFIKAT, & PENGUMUMAN)
// =========================================================================
async function loadMemberDashboard() {
  await loadPublicData();
  // Segarkan data user terbaru dari server
  const { data: fresh } = await db
    .from('osim_members')
    .select('*, osim_periods(nama_periode)')
    .eq('id', APP_STATE.user.id)
    .maybeSingle();

  if (fresh) {
    APP_STATE.user = { ...fresh, nama_periode: fresh.osim_periods?.nama_periode || '-' };
    localStorage.setItem('osim_user', JSON.stringify(APP_STATE.user));
  }

  const u = APP_STATE.user;
  document.getElementById('mem-greeting').textContent = u.nama_lengkap;
  document.getElementById('mem-subtitle').textContent = `${u.jabatan} • Periode ${u.nama_periode}`;

  const isAktif = u.status_verifikasi === 'AKTIF';
  document.getElementById('mem-status-badge').className = `px-3 py-1 rounded-full text-xs font-bold ${isAktif ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`;
  document.getElementById('mem-status-badge').textContent = isAktif ? '✓ AKUN AKTIF' : '⏳ MENUNGGU ACC PEMBINA';

  // Render E-KTA Preview
  const ktaSection = document.getElementById('section-ekta');
  if (isAktif) {
    ktaSection.classList.remove('opacity-50', 'pointer-events-none');
    document.getElementById('ekta-nama').textContent = u.nama_lengkap;
    document.getElementById('ekta-jabatan').textContent = u.jabatan;
    document.getElementById('ekta-kelas').textContent = `Kelas ${u.kelas || '-'} • ${u.kategori_role}`;
    document.getElementById('ekta-periode').textContent = `Periode ${u.nama_periode}`;
    document.getElementById('ekta-kode').textContent = u.kode_unik;
    const fotoEl = document.getElementById('ekta-foto');
    if (u.foto_url) fotoEl.src = u.foto_url;

    // Generate QR Code Verifikasi untuk tampilan layar E-KTA (offline via QRCode.js)
    const verifyUrl = `${window.location.origin}${window.location.pathname}?verify=${u.kode_unik}`;
    const qrBox = document.getElementById('ekta-qrcode');
    qrBox.innerHTML = '';
    new QRCode(qrBox, { text: verifyUrl, width: 72, height: 72, colorDark: '#0f766e', colorLight: '#ffffff' });
  } else {
    ktaSection.classList.add('opacity-50', 'pointer-events-none');
  }

  // Render Status Sertifikat
  const certArea = document.getElementById('cert-action-area');
  if (!u.acc_sertifikat_kepsek) {
    certArea.innerHTML = `<div class="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">⏳ Menunggu persetujuan (ACC) dari KAMAD (Kepala Madrasah) untuk membuka klaim sertifikat.</div>`;
  } else if (!u.sudah_klaim_sertifikat) {
    certArea.innerHTML = `
      <form onsubmit="handleClaimCert(event)" class="flex gap-2">
        <input id="input-kode-klaim" type="text" required placeholder="Masukkan Kode Klaim Pembina" class="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl uppercase font-mono">
        <button type="submit" class="px-4 py-2 bg-teal-700 text-white text-xs font-bold rounded-xl hover:bg-teal-800">Klaim</button>
      </form>`;
  } else {
    prepareCertificateCanvas();
    certArea.innerHTML = `
      <div class="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 mb-3">✓ Sertifikat Resmi sudah terbuka! Klik tombol di bawah untuk mengunduh.</div>
      <button onclick="downloadCertAsPDF('Sertifikat-OSIM-${u.kode_unik}.pdf')" class="w-full py-2.5 bg-emerald-600 text-white font-bold text-sm rounded-xl shadow hover:bg-emerald-700">⬇ Unduh Sertifikat Resmi (PDF)</button>`;
  }

  // Render Pengumuman
  const annBox = document.getElementById('mem-announcements');
  annBox.innerHTML = APP_STATE.announcements.length
    ? APP_STATE.announcements.map(a => `
        <div class="bg-white border border-slate-200 rounded-xl p-3.5">
          <p class="font-bold text-sm text-slate-800">${a.judul}</p>
          <p class="text-xs text-slate-600 mt-1 leading-relaxed">${a.isi}</p>
          ${a.tanggal_kegiatan ? `<p class="text-[11px] text-teal-700 font-semibold mt-1.5">📅 Agenda: ${a.tanggal_kegiatan}</p>` : ''}
        </div>`).join('')
    : `<p class="text-xs text-slate-400">Belum ada pengumuman terbaru.</p>`;
}

async function handleClaimCert(e) {
  e.preventDefault();
  const kode = document.getElementById('input-kode-klaim').value.trim();
  const { data, error } = await db.rpc('osim_claim_certificate', { p_member_id: APP_STATE.user.id, p_kode_klaim: kode });
  if (error) return showToast(error.message, 'error');
  if (!data.success) return showToast(data.message, 'error');
  showToast(data.message);
  loadMemberDashboard();
}

function prepareCertificateCanvas() {
  const u = APP_STATE.user;
  const s = APP_STATE.settings || {};

  // Format Tanggal Indonesia
  const tglTerbit = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  // Format Nomor Sertifikat Otomatis
  const tahun = new Date().getFullYear();
  const shortCode = (u.kode_unik || '001').split('-').pop();
  const noSertifikat = `${shortCode}/OSIM-MTs/AM/${tahun}`;

  document.getElementById('cert-yayasan').textContent = s.yayasan || 'Yayasan Pendidikan Islam Al-Muttaqiin';
  document.getElementById('cert-madrasah').textContent = s.nama_madrasah || 'MTsS Al-Muttaqiin';
  document.getElementById('cert-nomor').textContent = noSertifikat;
  document.getElementById('cert-tanggal').textContent = `Besitang, ${tglTerbit}`;
  document.getElementById('cert-nama').textContent = u.nama_lengkap;
  document.getElementById('cert-jabatan').textContent = `${u.jabatan} (${u.kategori_role})`;
  document.getElementById('cert-periode').textContent = `Periode Kepengurusan ${u.nama_periode}`;
  document.getElementById('cert-kepsek').textContent = s.nama_kepsek || 'SUBHAN, S.Pd.I';
  document.getElementById('cert-pembina').textContent = s.nama_pembina || 'DIKY ANANTA SEMBIRING, S.Pd.';

  if (s.logo_url) {
    document.getElementById('cert-logo').src = s.logo_url;
  }
}

// --- HELPER: Buat QR Code DataURL (Base64 PNG) tanpa bergantung server luar ---
function generateQRDataURL(text, size = 250, color = '#0f766e') {
  return new Promise((resolve) => {
    const tempDiv = document.createElement('div');
    tempDiv.style.position = 'fixed';
    tempDiv.style.left = '-9999px';
    document.body.appendChild(tempDiv);

    new QRCode(tempDiv, {
      text: text,
      width: size,
      height: size,
      colorDark: color,
      colorLight: '#ffffff'
    });

    setTimeout(() => {
      const canvas = tempDiv.querySelector('canvas');
      const dataUrl = canvas ? canvas.toDataURL('image/png') : null;
      document.body.removeChild(tempDiv);
      resolve(dataUrl);
    }, 150);
  });
}

// --- GENERATOR UNDUH PDF: SERTIFIKAT (A4 LANDSCAPE) DENGAN 2 TTE QR CODE ---
async function downloadCertAsPDF(filename = 'Sertifikat-OSIM.pdf') {
  const el = document.getElementById('cert-render-area');
  if (!el) return;
  showToast('Menyiapkan PDF Sertifikat...', 'info');

  try {
    const u = APP_STATE.user;
    const verifyUrl = `${window.location.origin}${window.location.pathname}?verify=${u.kode_unik}`;
    const qrDataUrl = await generateQRDataURL(verifyUrl, 250, '#134e4a');

    const canvas = await html2canvas(el, {
      scale: 2.5,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.98);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    const pdfWidth = pdf.internal.pageSize.getWidth();   // 297 mm
    const pdfHeight = pdf.internal.pageSize.getHeight(); // 210 mm
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

    // Tempel 2 QR Code TTE tepat di tengah ruang kosong di atas nama pejabat
    if (qrDataUrl) {
      const qrSize = 20; // ukuran 20x20 mm
      const qrY = pdfHeight - 45; // pas di ruang kosong antara jabatan & garis nama

      // QR Code Kiri (Pembina OSIM)
      const leftX = 56;
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(leftX - 1, qrY - 1, qrSize + 2, qrSize + 2, 1.5, 1.5, 'F');
      pdf.addImage(qrDataUrl, 'PNG', leftX, qrY, qrSize, qrSize);

      // QR Code Kanan (Kepala Madrasah)
      const rightX = pdfWidth - 56 - qrSize;
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(rightX - 1, qrY - 1, qrSize + 2, qrSize + 2, 1.5, 1.5, 'F');
      pdf.addImage(qrDataUrl, 'PNG', rightX, qrY, qrSize, qrSize);
    }

    pdf.save(filename);
    showToast('Sertifikat PDF berhasil diunduh!');
  } catch (err) {
    showToast('Gagal membuat PDF: ' + err.message, 'error');
  }
}

// --- GENERATOR UNDUH PDF: E-KTA (UKURAN KARTU) ---
async function downloadEKTAAsPDF(filename = 'EKTA-OSIM.pdf') {
  const el = document.getElementById('ekta-render-area');
  if (!el) return;
  showToast('Menyiapkan PDF E-KTA...', 'info');

  try {
    const u = APP_STATE.user;
    const verifyUrl = `${window.location.origin}${window.location.pathname}?verify=${u.kode_unik}`;
    const qrDataUrl = await generateQRDataURL(verifyUrl, 250, '#0f766e');

    // Sembunyikan sementara kotak QR HTML agar tidak dobel
    const qrBox = document.getElementById('ekta-qrcode');
    if (qrBox) qrBox.style.visibility = 'hidden';

    const canvas = await html2canvas(el, {
      scale: 3,
      useCORS: true,
      backgroundColor: '#0f766e',
      logging: false
    });

    if (qrBox) qrBox.style.visibility = 'visible';

    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const ratio = canvas.height / canvas.width;

    const cardWidth = 85.6; // Standar lebar kartu ID / ATM (mm)
    const cardHeight = cardWidth * ratio;

    const pdf = new jsPDF({
      orientation: cardWidth > cardHeight ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [cardWidth + 10, cardHeight + 10]
    });

    pdf.addImage(imgData, 'PNG', 5, 5, cardWidth, cardHeight);

    // Tempel QR Code langsung di pojok kanan bawah E-KTA
    if (qrDataUrl) {
      const qrSize = 15;
      const qrX = 5 + cardWidth - qrSize - 4.5;
      const qrY = 5 + cardHeight - qrSize - 3.5;
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(qrX - 1, qrY - 1, qrSize + 2, qrSize + 2, 1.5, 1.5, 'F');
      pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
    }

    pdf.save(filename);
    showToast('E-KTA PDF berhasil diunduh!');
  } catch (err) {
    showToast('Gagal membuat PDF: ' + err.message, 'error');
  }
}
