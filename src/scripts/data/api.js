import { getAccessToken } from '../utils/auth';
import { convertBlobToBase64 } from '../utils';
import {
  DB_STORES,
  dbGetAll,
  dbGetAllByIndex,
  dbGetByIndex,
  dbGetByKey,
  dbPut,
} from './local-db';

const DEFAULT_ADMIN_EMAIL = 'admin@laporpak.id';
const DEFAULT_ADMIN_PASSWORD = 'admin12345';
const DEFAULT_ADMIN_NAME = 'Admin LaporPak';

const REPORT_STATUSES = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
};

function generateId(prefix = '') {
  const randomPart =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return prefix ? `${prefix}-${randomPart}` : randomPart;
}

function createResponse(ok, message, data = null) {
  return {
    ok,
    message,
    data,
  };
}

function createUserPhotoUrl(name) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`;
}

function normalizeUserRole(role) {
  return role === 'admin' ? 'admin' : 'user';
}

function isUserVerified(user) {
  if (normalizeUserRole(user?.role) === 'admin') {
    return true;
  }

  if (typeof user?.isVerified === 'boolean') {
    return user.isVerified;
  }

  return true;
}

function normalizeReportStatus(status) {
  if (Object.values(REPORT_STATUSES).includes(status)) {
    return status;
  }

  return REPORT_STATUSES.PENDING;
}

async function ensureDefaultAdminUser() {
  const existedAdmin = await dbGetByIndex(DB_STORES.USERS, 'email', DEFAULT_ADMIN_EMAIL);

  if (existedAdmin) {
    return existedAdmin;
  }

  const adminUser = {
    id: generateId('user'),
    name: DEFAULT_ADMIN_NAME,
    email: DEFAULT_ADMIN_EMAIL,
    password: DEFAULT_ADMIN_PASSWORD,
    role: 'admin',
    isVerified: true,
    verifiedAt: new Date().toISOString(),
    photoUrl: createUserPhotoUrl(DEFAULT_ADMIN_NAME),
    createdAt: new Date().toISOString(),
  };

  await dbPut(DB_STORES.USERS, adminUser);

  return adminUser;
}

async function getCurrentSession() {
  const accessToken = getAccessToken();

  if (!accessToken) {
    return null;
  }

  return dbGetByKey(DB_STORES.SESSIONS, accessToken);
}

async function getCurrentUser() {
  const session = await getCurrentSession();

  if (!session) {
    return null;
  }

  return dbGetByKey(DB_STORES.USERS, session.userId);
}

function toReportViewModel(report, user) {
  return {
    id: report.id,
    title: report.title,
    status: normalizeReportStatus(report.status),
    damageLevel: report.damageLevel,
    description: report.description,
    evidenceImages: report.evidenceImages,
    location: {
      latitude: Number(report.location.latitude),
      longitude: Number(report.location.longitude),
      placeName: report.location.placeName || '',
    },
    reporter: {
      id: user.id,
      name: user.name,
      photoUrl: user.photoUrl,
    },
    createdAt: report.createdAt,
  };
}

export async function getRegistered({ name, email, password }) {
  if (!name || !email || !password) {
    return createResponse(false, 'Nama, email, dan password wajib diisi.');
  }

  await ensureDefaultAdminUser();

  const normalizedEmail = email.trim().toLowerCase();
  const existedUser = await dbGetByIndex(DB_STORES.USERS, 'email', normalizedEmail);

  if (existedUser) {
    return createResponse(false, 'Email sudah terdaftar. Gunakan email lain.');
  }

  const user = {
    id: generateId('user'),
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: 'user',
    isVerified: false,
    photoUrl: createUserPhotoUrl(name.trim()),
    createdAt: new Date().toISOString(),
  };

  await dbPut(DB_STORES.USERS, user);

  return createResponse(true, 'Registrasi berhasil. Akun Anda menunggu verifikasi admin.', {
    userId: user.id,
  });
}

export async function getLogin({ email, password }) {
  if (!email || !password) {
    return createResponse(false, 'Email dan password wajib diisi.');
  }

  await ensureDefaultAdminUser();

  const normalizedEmail = email.trim().toLowerCase();
  const user = await dbGetByIndex(DB_STORES.USERS, 'email', normalizedEmail);

  if (!user) {
    return createResponse(false, 'Email belum terdaftar. Silakan daftar terlebih dahulu.', {
      reason: 'EMAIL_NOT_REGISTERED',
    });
  }

  if (user.password !== password) {
    return createResponse(false, 'Password yang Anda masukkan salah.', {
      reason: 'INVALID_PASSWORD',
    });
  }

  if (!isUserVerified(user)) {
    return createResponse(false, 'Email sudah terdaftar tetapi belum diverifikasi admin.', {
      reason: 'EMAIL_NOT_VERIFIED',
    });
  }

  const accessToken = generateId('token');

  await dbPut(DB_STORES.SESSIONS, {
    token: accessToken,
    userId: user.id,
    createdAt: new Date().toISOString(),
  });

  return createResponse(true, 'Login berhasil.', {
    accessToken,
    userId: user.id,
    name: user.name,
    role: normalizeUserRole(user.role),
  });
}

export async function getMyUserInfo() {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.');
  }

  return createResponse(true, 'Data pengguna berhasil diambil.', {
    id: user.id,
    name: user.name,
    email: user.email,
    role: normalizeUserRole(user.role),
    isVerified: isUserVerified(user),
    photoUrl: user.photoUrl,
  });
}

export async function getPendingUserVerifications() {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.', []);
  }

  if (normalizeUserRole(user.role) !== 'admin') {
    return createResponse(false, 'Hanya admin yang dapat melihat daftar verifikasi.', []);
  }

  const users = await dbGetAll(DB_STORES.USERS);
  const pendingUsers = users
    .filter((item) => normalizeUserRole(item.role) === 'user' && !isUserVerified(item))
    .map((item) => ({
      id: item.id,
      name: item.name,
      email: item.email,
      createdAt: item.createdAt,
    }))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return createResponse(true, 'Daftar verifikasi email berhasil diambil.', pendingUsers);
}

export async function verifyUserRegistrationById(userId) {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.');
  }

  if (normalizeUserRole(user.role) !== 'admin') {
    return createResponse(false, 'Hanya admin yang dapat memverifikasi pengguna.');
  }

  const targetUser = await dbGetByKey(DB_STORES.USERS, userId);

  if (!targetUser) {
    return createResponse(false, 'Pengguna tidak ditemukan.');
  }

  if (normalizeUserRole(targetUser.role) !== 'user') {
    return createResponse(false, 'Akun ini tidak dapat diverifikasi.');
  }

  if (isUserVerified(targetUser)) {
    return createResponse(true, 'Email pengguna sudah terverifikasi.', {
      id: targetUser.id,
      email: targetUser.email,
      isVerified: true,
    });
  }

  const verifiedUser = {
    ...targetUser,
    role: normalizeUserRole(targetUser.role),
    isVerified: true,
    verifiedAt: new Date().toISOString(),
  };

  await dbPut(DB_STORES.USERS, verifiedUser);

  return createResponse(true, 'Email pengguna berhasil diverifikasi.', {
    id: verifiedUser.id,
    email: verifiedUser.email,
    isVerified: true,
  });
}

export async function getAllReports() {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.');
  }

  const reports = await dbGetAll(DB_STORES.REPORTS);
  const users = await dbGetAll(DB_STORES.USERS);
  const usersMap = new Map(users.map((item) => [item.id, item]));

  const reportItems = reports
    .map((report) => {
      const reporter = usersMap.get(report.reporterId);
      if (!reporter) {
        return null;
      }

      return toReportViewModel(report, reporter);
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return createResponse(true, 'Daftar laporan berhasil diambil.', reportItems);
}

export async function getReportById(id) {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.');
  }

  const report = await dbGetByKey(DB_STORES.REPORTS, id);

  if (!report) {
    return createResponse(false, 'Laporan tidak ditemukan.');
  }

  const reporter = await dbGetByKey(DB_STORES.USERS, report.reporterId);

  if (!reporter) {
    return createResponse(false, 'Data pelapor tidak ditemukan.');
  }

  return createResponse(true, 'Detail laporan berhasil diambil.', toReportViewModel(report, reporter));
}

export async function storeNewReport({
  title,
  damageLevel,
  description,
  evidenceImages,
  latitude,
  longitude,
}) {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.');
  }

  const encodedImages = await Promise.all(
    (evidenceImages || []).map(async (evidenceImage) => {
      if (typeof evidenceImage === 'string') {
        return evidenceImage;
      }

      return convertBlobToBase64(evidenceImage);
    }),
  );

  const report = {
    id: generateId('report'),
    title: (title || '').trim(),
    status: REPORT_STATUSES.PENDING,
    damageLevel: damageLevel || 'minor',
    description: (description || '').trim(),
    evidenceImages: encodedImages,
    location: {
      latitude: Number(latitude),
      longitude: Number(longitude),
      placeName: '',
    },
    reporterId: user.id,
    createdAt: new Date().toISOString(),
  };

  await dbPut(DB_STORES.REPORTS, report);

  return createResponse(true, 'Laporan berhasil disimpan ke database lokal.', {
    id: report.id,
  });
}

export async function updateReportStatusById(reportId, { status }) {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.');
  }

  if (normalizeUserRole(user.role) !== 'admin') {
    return createResponse(false, 'Hanya admin yang dapat mengubah status laporan.');
  }

  const report = await dbGetByKey(DB_STORES.REPORTS, reportId);

  if (!report) {
    return createResponse(false, 'Laporan tidak ditemukan.');
  }

  const nextStatus = normalizeReportStatus(status);

  await dbPut(DB_STORES.REPORTS, {
    ...report,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  });

  return createResponse(true, 'Status laporan berhasil diperbarui.', {
    id: reportId,
    status: nextStatus,
  });
}

export async function getAllCommentsByReportId(reportId) {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.', []);
  }

  const report = await dbGetByKey(DB_STORES.REPORTS, reportId);
  if (!report) {
    return createResponse(false, 'Laporan tidak ditemukan.', []);
  }

  const comments = await dbGetAllByIndex(DB_STORES.COMMENTS, 'reportId', reportId);
  const users = await dbGetAll(DB_STORES.USERS);
  const usersMap = new Map(users.map((item) => [item.id, item]));

  const commentItems = comments
    .map((comment) => {
      const commenter = usersMap.get(comment.commenterId);
      if (!commenter) {
        return null;
      }

      return {
        id: comment.id,
        body: comment.body,
        createdAt: comment.createdAt,
        commenter: {
          id: commenter.id,
          name: commenter.name,
          photoUrl: commenter.photoUrl,
        },
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return createResponse(true, 'Daftar komentar berhasil diambil.', commentItems);
}

export async function storeNewCommentByReportId(reportId, { body }) {
  const user = await getCurrentUser();

  if (!user) {
    return createResponse(false, 'Sesi tidak valid. Silakan login kembali.');
  }

  const report = await dbGetByKey(DB_STORES.REPORTS, reportId);
  if (!report) {
    return createResponse(false, 'Laporan tidak ditemukan.');
  }

  const comment = {
    id: generateId('comment'),
    reportId,
    commenterId: user.id,
    body: (body || '').trim(),
    createdAt: new Date().toISOString(),
  };

  await dbPut(DB_STORES.COMMENTS, comment);

  return createResponse(true, 'Komentar berhasil dikirim.', {
    id: comment.id,
  });
}

export async function subscribePushNotification() {
  return createResponse(true, 'Subscribe notifikasi tersimpan.');
}

export async function unsubscribePushNotification() {
  return createResponse(true, 'Unsubscribe notifikasi berhasil.');
}

export async function sendReportToMeViaNotification() {
  return createResponse(true, 'Notifikasi simulasi berhasil dikirim.');
}

export async function sendReportToUserViaNotification() {
  return createResponse(true, 'Notifikasi simulasi berhasil dikirim ke pengguna.');
}

export async function sendReportToAllUserViaNotification() {
  return createResponse(true, 'Notifikasi simulasi berhasil dikirim ke semua pengguna.');
}

export async function sendCommentToReportOwnerViaNotification() {
  return createResponse(true, 'Notifikasi simulasi komentar berhasil dikirim.');
}
