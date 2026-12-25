const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', 'config', 'config.env') });

function parseCsvLine(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur);
  return cols;
}

function loadCsvDocs(fileName, transform) {
  const csvPath = path.join(__dirname, fileName);
  const raw = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());

  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const row = {};
    headers.forEach((h, idx) => {
      if (h !== 'ลำดับ') {
        row[h] = (values[idx] || '').trim();
      }
    });
    return transform ? transform(row) : row;
  });
}

async function seedCollection(collectionName, docs) {
  const collection = mongoose.connection.collection(collectionName);
  await collection.deleteMany({});
  if (docs.length === 0) {
    console.log(`No documents to seed for ${collectionName}.`);
    return;
  }
  const result = await collection.insertMany(docs);
  console.log(`Seeded ${result.insertedCount} ${collectionName} into MongoDB.`);
}

async function buildAppointmentDocs(rows) {
  const usersCol = mongoose.connection.collection('users');
  const hospitalsCol = mongoose.connection.collection('hospitals');

  const users = await usersCol.find({}, { projection: { email: 1 } }).toArray();
  const hospitals = await hospitalsCol
    .find({}, { projection: { name: 1 } })
    .toArray();

  const userIdByEmail = new Map(users.map((u) => [u.email, u._id]));
  const hospitalIdByName = new Map(hospitals.map((h) => [h.name, h._id]));

  return rows.map((row, idx) => {
    const userId = userIdByEmail.get(row.userEmail);
    if (!userId) {
      throw new Error(
        `appointments.csv row ${idx + 2}: user not found for email "${row.userEmail}"`,
      );
    }

    const hospitalId = hospitalIdByName.get(row.hospitalName);
    if (!hospitalId) {
      throw new Error(
        `appointments.csv row ${idx + 2}: hospital not found for name "${row.hospitalName}"`,
      );
    }

    const apptDate = new Date(row.apptDate);
    if (!row.apptDate || Number.isNaN(apptDate.getTime())) {
      throw new Error(
        `appointments.csv row ${idx + 2}: invalid apptDate "${row.apptDate}"`,
      );
    }

    const createdAt = row.createdAt ? new Date(row.createdAt) : new Date();
    if (Number.isNaN(createdAt.getTime())) {
      throw new Error(
        `appointments.csv row ${idx + 2}: invalid createdAt "${row.createdAt}"`,
      );
    }

    return {
      apptDate,
      user: userId,
      hospital: hospitalId,
      createdAt,
    };
  });
}

async function seed() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) throw new Error('MONGO_URI is not set');

  const hospitals = loadCsvDocs('hospital.csv');
  const users = loadCsvDocs('users.csv', (row) => {
    if (row.createdAt) {
      row.createdAt = new Date(row.createdAt);
    }
    if (row.__v !== undefined && row.__v !== '') {
      row.__v = parseInt(row.__v, 10);
    }
    return row;
  });
  const appointmentRows = loadCsvDocs('appointments.csv');

  await mongoose.connect(mongoUri);
  try {
    await seedCollection('hospitals', hospitals);
    await seedCollection('users', users);
    const appointments = await buildAppointmentDocs(appointmentRows);
    await seedCollection('appointments', appointments);
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
