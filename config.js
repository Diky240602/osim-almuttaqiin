// =========================================================================
// KONFIGURASI SUPABASE - OSIM MTs Al-Muttaqiin
// =========================================================================
const SUPABASE_URL = 'GANTI_DENGAN_PROJECT_URL_SUPABASE_ANDA';
const SUPABASE_ANON_KEY = 'GANTI_DENGAN_ANON_PUBLIC_KEY_SUPABASE_ANDA';

// Inisialisasi Client Supabase (menggunakan library global dari CDN)
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// State Global Aplikasi
const APP_STATE = {
  user: null,          // Data pengguna yang sedang login
  settings: null,      // Identitas madrasah, logo, TTD digital
  periods: [],         // Daftar periode kepengurusan
  announcements: []    // Daftar pengumuman aktif
};