// =========================================================================
// KONFIGURASI SUPABASE - OSIM MTs Al-Muttaqiin
// =========================================================================
const SUPABASE_URL = 'https://egvliflyjtczojhmwroa.supabase.co/rest/v1/';
const SUPABASE_ANON_KEY = 'sb_publishable_ZV2QBuuobbF8hO3QQbX1wQ_mMQTMjpl';

// Inisialisasi Client Supabase (menggunakan library global dari CDN)
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// State Global Aplikasi
const APP_STATE = {
  user: null,          // Data pengguna yang sedang login
  settings: null,      // Identitas madrasah, logo, TTD digital
  periods: [],         // Daftar periode kepengurusan
  announcements: []    // Daftar pengumuman aktif
};
