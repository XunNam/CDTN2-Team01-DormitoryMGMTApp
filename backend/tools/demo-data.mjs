import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import argon2 from 'argon2';

export const demoVersion = 2;
export const passwordOptions = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1, hashLength: 64 };
const tables = ['student_profiles', 'student_accounts', 'staff_accounts', 'buildings', 'rooms',
  'applications', 'residence_records', 'room_fee_receipts', 'sessions'];

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createManifest() {
  const account = (role, identifier, displayName, gender = null) => ({
    id: randomUUID(), profileId: role === 'SV' ? randomUUID() : null,
    role, identifier, displayName, gender,
    password: `Demo-${randomBytes(12).toString('base64url')}`,
  });
  const surnames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ'];
  const maleNames = ['Minh', 'Huy', 'Khang', 'Bảo', 'Long', 'Khôi', 'Phong', 'Duy', 'Đạt', 'Quân', 'Kiên', 'Tuấn'];
  const femaleNames = ['Linh', 'Trang', 'Ngọc', 'Mai', 'Thảo', 'Hương', 'Hà', 'Yến', 'Vy', 'Như', 'Quỳnh', 'Chi'];
  const pick = values => values[randomInt(values.length)];
  const used = new Set(['admin', 'bql']);
  const students = Array.from({ length: 50 }, (_, i) => {
    const gender = i < 25 ? 'MALE' : 'FEMALE';
    let name, username;
    do {
      name = [pick(surnames), pick(gender === 'MALE' ? ['Văn', 'Đức', 'Quốc', 'Gia', 'Hoàng', 'Hữu'] : ['Thị', 'Ngọc', 'Thu', 'Thanh', 'Bảo', 'Diệu']),
        pick(gender === 'MALE' ? maleNames : femaleNames)].join(' ');
      username = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/\s/g, '').toLowerCase();
    } while (used.has(username));
    used.add(username);
    return account('SV', username, name, gender);
  });
  const rooms = Array.from({ length: 20 }, (_, i) => ({
    id: randomUUID(), code: `I${String(101 + i)}`, gender: i < 10 ? 'MALE' : 'FEMALE',
    capacity: 6, feeVnd: '1000000',
  }));
  // Leave five students of each gender without any application.
  for (const gender of ['MALE', 'FEMALE']) {
    const selected = shuffle(students.filter(s => s.gender === gender)).slice(0, 20);
    const spaces = shuffle(rooms.filter(r => r.gender === gender).flatMap(r => Array(r.capacity).fill(r)));
    selected.forEach((student, i) => { student.roomId = spaces[i].id; });
  }
  return { version: demoVersion, createdAt: new Date().toISOString(), buildingId: randomUUID(),
    accounts: [{ ...account('ADMIN', 'admin', 'Admin'), password: 'admin' },
      { ...account('BQL', 'bql', 'BQL'), password: 'bql' }, ...students], rooms };
}

export function validateManifest(manifest) {
  if (![1, demoVersion].includes(manifest?.version) || manifest.accounts?.length !== 52 || manifest.rooms?.length !== 20) {
    throw new Error('Invalid demo manifest. Restore the original demo-output directory.');
  }
  const students = manifest.accounts.filter(a => a.role === 'SV');
  const rooms = new Map(manifest.rooms.map(r => [r.id, r]));
  if (manifest.accounts.filter(a => a.role === 'ADMIN').length !== 1
    || manifest.accounts.filter(a => a.role === 'BQL').length !== 1 || students.length !== 50
    || students.filter(a => a.roomId).length !== 40
    || new Set(manifest.accounts.map(a => a.identifier)).size !== 52) throw new Error('Invalid demo account distribution');
  for (const student of students) {
    if (student.roomId && rooms.get(student.roomId)?.gender !== student.gender) throw new Error('Invalid demo allocation');
  }
  for (const room of rooms.values()) {
    if (students.filter(a => a.roomId === room.id).length > room.capacity) throw new Error('Demo room over capacity');
  }
  for (const account of manifest.accounts) {
    const demoStaff = manifest.version === 2 && ((account.role === 'ADMIN' && account.identifier === 'admin' && account.password === 'admin')
      || (account.role === 'BQL' && account.identifier === 'bql' && account.password === 'bql'));
    if (typeof account.password !== 'string' || (!demoStaff && account.password.length < 8) || account.password.length > 128) {
      throw new Error('Invalid demo password');
    }
  }
}

// Caller owns BEGIN/COMMIT and must acquire the common business lock first.
// This initializer is for a dedicated demo database, never an application endpoint.
export async function seedDemo(client, manifest) {
  validateManifest(manifest);
  const admin = manifest.accounts.find(a => a.role === 'ADMIN');
  const bql = manifest.accounts.find(a => a.role === 'BQL');
  const existing = await client.query('SELECT id FROM staff_accounts WHERE id=$1 AND username=$2', [admin.id, admin.identifier]);
  const building = await client.query('SELECT id FROM buildings WHERE id=$1 AND code=$2', [manifest.buildingId, 'I']);
  if (existing.rowCount === 1 && building.rowCount === 1) return { seeded: false };
  for (const table of tables) {
    if ((await client.query(`SELECT EXISTS (SELECT 1 FROM ${table}) AS present`)).rows[0].present) {
      throw new Error('Refusing to seed a nonempty database that does not match this demo manifest');
    }
  }
  const period = await client.query('SELECT status,updated_by FROM registration_period WHERE id=1');
  if (period.rowCount !== 1 || period.rows[0].status !== 'CLOSED' || period.rows[0].updated_by !== null) {
    throw new Error('Registration period is not a fresh baseline');
  }
  for (const account of manifest.accounts) {
    const hash = await argon2.hash(account.password, passwordOptions);
    if (account.role === 'SV') {
      await client.query(`INSERT INTO student_profiles(id,student_code,full_name,gender,class_name,faculty)
        VALUES($1,$2,$3,$4,'DEMO-01','Khoa minh họa')`,
      [account.profileId, account.identifier.toUpperCase(), account.displayName, account.gender]);
      await client.query('INSERT INTO student_accounts(id,student_id,password_hash) VALUES($1,$2,$3)',
        [account.id, account.profileId, hash]);
    } else {
      await client.query('INSERT INTO staff_accounts(id,username,display_name,role,password_hash) VALUES($1,$2,$3,$4,$5)',
        [account.id, account.identifier, account.displayName, account.role, hash]);
    }
  }
  await client.query("INSERT INTO buildings(id,code,name) VALUES($1,'I','Tòa I')", [manifest.buildingId]);
  for (const room of manifest.rooms) {
    await client.query('INSERT INTO rooms(id,building_id,code,capacity,gender,fee_vnd) VALUES($1,$2,$3,$4,$5,$6)',
      [room.id, manifest.buildingId, room.code, room.capacity, room.gender, room.feeVnd]);
  }
  await client.query("UPDATE registration_period SET status='OPEN',updated_by=$1 WHERE id=1", [bql.id]);
  for (const student of manifest.accounts.filter(a => a.role === 'SV' && a.roomId)) {
    const applicationId = randomUUID();
    await client.query('INSERT INTO applications(id,student_id,preferred_room_id) VALUES($1,$2,$3)',
      [applicationId, student.profileId, student.roomId]);
    await client.query("UPDATE applications SET status='APPROVED',reviewed_by=$2 WHERE id=$1", [applicationId, bql.id]);
    await client.query('INSERT INTO residence_records(application_id,student_id,room_id,allocated_by) VALUES($1,$2,$3,$4)',
      [applicationId, student.profileId, student.roomId, bql.id]);
  }
  // Force deferred application/residence pairing checks before reporting success.
  await client.query('SET CONSTRAINTS ALL IMMEDIATE');
  return { seeded: true };
}

export function accountsCsv(manifest) {
  const rooms = new Map(manifest.rooms.map(r => [r.id, r.code]));
  const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const rows = [['Loại đăng nhập', 'Vai trò', 'Tên đăng nhập / MSSV', 'Mật khẩu demo ban đầu', 'Họ tên minh họa', 'Giới tính', 'Phòng ban đầu', 'Trạng thái ban đầu'],
    ...manifest.accounts.map(a => [a.role === 'SV' ? 'STUDENT' : 'STAFF', a.role, a.identifier, a.password,
      a.displayName, a.gender, rooms.get(a.roomId) ?? '', a.role !== 'SV' ? '' : a.roomId ? 'Đã xếp phòng' : 'Chưa đăng ký'])];
  return '\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}
