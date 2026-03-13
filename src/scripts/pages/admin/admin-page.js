import * as LaporPakAPI from '../../data/api';
import { generateLoaderAbsoluteTemplate } from '../../templates';
import { showFormattedDate } from '../../utils';

export default class AdminPage {
  async render() {
    return `
      <section class="container admin-page">
        <h1 class="section-title admin-page__title">Panel Admin</h1>
        <p class="admin-page__subtitle">Verifikasi email pendaftar baru dan lanjutkan tindak lanjut laporan warga.</p>

        <div id="admin-panel-content" class="admin-panel-content"></div>
        <div id="admin-panel-loading"></div>
      </section>
    `;
  }

  async afterRender() {
    this.showLoading();

    try {
      const myInfoResponse = await LaporPakAPI.getMyUserInfo();

      if (!myInfoResponse.ok) {
        this.renderError(myInfoResponse.message);
        return;
      }

      if (myInfoResponse.data.role !== 'admin') {
        this.renderForbidden();
        return;
      }

      await this.loadPendingVerifications();
    } catch (error) {
      this.renderError(error.message);
    } finally {
      this.hideLoading();
    }
  }

  async loadPendingVerifications() {
    const response = await LaporPakAPI.getPendingUserVerifications();

    if (!response.ok) {
      this.renderError(response.message);
      return;
    }

    if (response.data.length <= 0) {
      document.getElementById('admin-panel-content').innerHTML = `
        <div class="admin-empty">
          <h2>Tidak ada verifikasi tertunda</h2>
          <p>Semua email pendaftar sudah diverifikasi.</p>
          <a class="btn btn-outline" href="#/reports">Lihat Daftar Laporan</a>
        </div>
      `;
      return;
    }

    const rowsHtml = response.data
      .map(
        (user) => `
          <tr>
            <td>${user.name}</td>
            <td>${user.email}</td>
            <td>${showFormattedDate(user.createdAt, 'id-ID')}</td>
            <td>
              <button type="button" class="btn btn-transparent" data-verify-user-id="${user.id}">
                Verifikasi
              </button>
            </td>
          </tr>
        `,
      )
      .join('');

    document.getElementById('admin-panel-content').innerHTML = `
      <div class="admin-card">
        <h2>Email Menunggu Verifikasi</h2>
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Tanggal Daftar</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.querySelectorAll('[data-verify-user-id]').forEach((button) => {
      button.addEventListener('click', async (event) => {
        const userId = event.currentTarget.getAttribute('data-verify-user-id');
        const verifyResponse = await LaporPakAPI.verifyUserRegistrationById(userId);

        if (!verifyResponse.ok) {
          alert(verifyResponse.message);
          return;
        }

        alert(verifyResponse.message);
        await this.loadPendingVerifications();
      });
    });
  }

  renderForbidden() {
    document.getElementById('admin-panel-content').innerHTML = `
      <div class="admin-forbidden">
        <h2>Akses ditolak</h2>
        <p>Halaman ini hanya dapat diakses oleh admin.</p>
      </div>
    `;
  }

  renderError(message) {
    document.getElementById('admin-panel-content').innerHTML = `
      <div class="admin-forbidden">
        <h2>Terjadi kesalahan</h2>
        <p>${message || 'Tidak dapat memuat panel admin.'}</p>
      </div>
    `;
  }

  showLoading() {
    document.getElementById('admin-panel-loading').innerHTML = generateLoaderAbsoluteTemplate();
  }

  hideLoading() {
    document.getElementById('admin-panel-loading').innerHTML = '';
  }
}
