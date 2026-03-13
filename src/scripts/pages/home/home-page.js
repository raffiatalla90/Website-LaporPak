export default class HomePage {
  async render() {
    return `
      <section class="home-hero">
        <div class="container home-hero__container">
          <p class="home-hero__eyebrow">Platform Pelaporan Warga</p>
          <h1 class="home-hero__title">LaporPak</h1>
          <p class="home-hero__description">
            LaporPak adalah media digital untuk membantu masyarakat menyampaikan laporan kerusakan fasilitas umum
            dengan cepat, jelas, dan terdokumentasi.
          </p>
          <div class="home-hero__actions">
            <a class="btn" href="#/new">Buat Laporan</a>
            <a class="btn btn-outline" href="#/reports">Lihat Daftar Laporan</a>
          </div>
        </div>
      </section>

      <section class="container home-about">
        <h2 class="home-section__title">Tentang LaporPak</h2>
        <p>
          Melalui LaporPak, warga dapat mengirimkan laporan jalan rusak, lampu jalan mati, saluran tersumbat,
          hingga fasilitas umum lain yang membutuhkan tindak lanjut. Setiap laporan dapat dilengkapi foto,
          lokasi, dan deskripsi agar proses verifikasi lebih akurat.
        </p>
      </section>

      <section class="container home-features">
        <h2 class="home-section__title">Apa yang bisa dilakukan?</h2>
        <div class="home-features__grid">
          <article class="home-feature-card">
            <h3>Lapor Cepat</h3>
            <p>Kirim laporan dalam beberapa langkah langsung dari perangkat Anda.</p>
          </article>
          <article class="home-feature-card">
            <h3>Lampirkan Bukti</h3>
            <p>Tambahkan foto dan titik lokasi untuk memperjelas kondisi di lapangan.</p>
          </article>
          <article class="home-feature-card">
            <h3>Pantau Laporan</h3>
            <p>Lihat daftar laporan yang masuk dan detail informasi pada setiap laporan.</p>
          </article>
        </div>
      </section>
    `;
  }

  async afterRender() {}
}
