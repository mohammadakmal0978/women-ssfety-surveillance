import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs/promises';
import path from 'path';
import type {
  AdminOverviewResponse,
  AlertMode,
  AlertStatus,
  ContactMessage,
  ContactStatus,
  EscortRequest,
  EscortStatus,
  IncidentCategory,
  IncidentReport,
  IncidentSeverity,
  IncidentStatus,
  PatrolUnit,
  PublicIncidentReport,
  PublicSosSummary,
  SafeZone,
  SosAlert,
  SurveillanceCamera,
  TrustedContact,
} from './src/types.ts';

dotenv.config();

// Ensure Vite middleware (createViteServer) sees VITE_GOOGLE_MAPS_API_KEY when AI Studio injects GOOGLE_MAPS_API_KEY
const runtimeMapsKey = (
  process.env.VITE_GOOGLE_MAPS_API_KEY ||
  process.env.GOOGLE_MAPS_API_KEY ||
  ''
).trim();
if (runtimeMapsKey && !runtimeMapsKey.startsWith('MY_') && !runtimeMapsKey.includes('PLACEHOLDER')) {
  process.env.VITE_GOOGLE_MAPS_API_KEY = runtimeMapsKey;
}

interface StoredSosAlert extends SosAlert {
  receiptTokenHash: string;
}

interface DatabaseSchema {
  adminCredential: { salt: string; hash: string } | null;
  cameras: SurveillanceCamera[];
  patrolUnits: PatrolUnit[];
  safeZones: SafeZone[];
  alerts: StoredSosAlert[];
  incidents: IncidentReport[];
  trustedContacts: TrustedContact[];
  escorts: EscortRequest[];
  contacts: ContactMessage[];
}

const PORT = 3000;
const DATA_DIR = process.env.VERCEL
  ? path.resolve('/tmp', 'hersignal-data')
  : path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'aegis-db.json');

const ALLOWED_CATEGORIES: IncidentCategory[] = [
  'Harassment',
  'Stalking',
  'Suspicious Activity',
  'Poor Lighting',
  'Medical Distress',
  'Unauthorized Entry',
];

const ALLOWED_SEVERITIES: IncidentSeverity[] = ['Low', 'Medium', 'High', 'Critical'];
const ALLOWED_INCIDENT_STATUSES: IncidentStatus[] = [
  'Pending',
  'Investigating',
  'Patrol Dispatched',
  'Resolved',
];
const ALLOWED_ALERT_STATUSES: AlertStatus[] = [
  'Active',
  'Acknowledged',
  'Dispatched',
  'Resolved',
  'Cancelled',
];
const ALLOWED_ESCORT_STATUSES: EscortStatus[] = ['Requested', 'Assigned', 'Completed'];
const ALLOWED_CONTACT_STATUSES: ContactStatus[] = ['New', 'Reviewed', 'Responded'];

const CAMPUS_SECTORS: Record<string, { lat: number; lng: number; mapX: number; mapY: number }> = {
  'North Main Gate': { lat: 28.6139, lng: 77.209, mapX: 22, mapY: 20 },
  'Central Library Plaza': { lat: 28.6145, lng: 77.2104, mapX: 48, mapY: 38 },
  'Women Hostel Block B': { lat: 28.6129, lng: 77.2082, mapX: 78, mapY: 28 },
  'Campus Transit Hub': { lat: 28.6152, lng: 77.2116, mapX: 28, mapY: 74 },
  'Science Lab Walkway': { lat: 28.6134, lng: 77.2111, mapX: 66, mapY: 66 },
  'Auditorium South Gate': { lat: 28.6122, lng: 77.2096, mapX: 52, mapY: 82 },
};

function nowIso(): string {
  return new Date().toISOString();
}

function createInitialDb(): DatabaseSchema {
  const created = nowIso();
  return {
    adminCredential: null,
    cameras: [
      {
        id: 'cam-1',
        code: 'CAM-01',
        name: 'North Gate Crosswalk',
        sector: 'North Main Gate',
        lat: 28.6139,
        lng: 77.209,
        mapX: 22,
        mapY: 20,
        status: 'Streaming',
        lightingLux: 420,
        crowdLevel: 'Moderate',
        aiTracking: true,
        nightVision: false,
        sirenActive: false,
        lastMotionAt: created,
      },
      {
        id: 'cam-2',
        code: 'CAM-02',
        name: 'Central Library Plaza',
        sector: 'Central Library Plaza',
        lat: 28.6145,
        lng: 77.2104,
        mapX: 48,
        mapY: 38,
        status: 'Streaming',
        lightingLux: 510,
        crowdLevel: 'High',
        aiTracking: true,
        nightVision: false,
        sirenActive: false,
        lastMotionAt: created,
      },
      {
        id: 'cam-3',
        code: 'CAM-03',
        name: 'Hostel Block B Courtyard',
        sector: 'Women Hostel Block B',
        lat: 28.6129,
        lng: 77.2082,
        mapX: 78,
        mapY: 28,
        status: 'Streaming',
        lightingLux: 380,
        crowdLevel: 'Low',
        aiTracking: true,
        nightVision: true,
        sirenActive: false,
        lastMotionAt: created,
      },
      {
        id: 'cam-4',
        code: 'CAM-04',
        name: 'Campus Shuttle Transit Hub',
        sector: 'Campus Transit Hub',
        lat: 28.6152,
        lng: 77.2116,
        mapX: 28,
        mapY: 74,
        status: 'Streaming',
        lightingLux: 465,
        crowdLevel: 'Moderate',
        aiTracking: true,
        nightVision: false,
        sirenActive: false,
        lastMotionAt: created,
      },
    ],
    patrolUnits: [
      {
        id: 'unit-1',
        callSign: 'Shakti-01',
        officerName: 'SI Kavita Rao',
        sector: 'North Main Gate',
        lat: 28.6141,
        lng: 77.2093,
        mapX: 27,
        mapY: 26,
        status: 'Patrolling',
        assignedAlertId: null,
        etaMinutes: 2,
      },
      {
        id: 'unit-2',
        callSign: 'Durga-02',
        officerName: 'Constable Meera Nair',
        sector: 'Women Hostel Block B',
        lat: 28.6131,
        lng: 77.2085,
        mapX: 72,
        mapY: 34,
        status: 'Available',
        assignedAlertId: null,
        etaMinutes: 3,
      },
      {
        id: 'unit-3',
        callSign: 'Tejas-03',
        officerName: 'ASI Ananya Verma',
        sector: 'Campus Transit Hub',
        lat: 28.6149,
        lng: 77.2112,
        mapX: 35,
        mapY: 68,
        status: 'Patrolling',
        assignedAlertId: null,
        etaMinutes: 2,
      },
    ],
    safeZones: [
      {
        id: 'sz-1',
        name: 'Main Gate Pink Police Booth',
        type: 'Security Booth',
        sector: 'North Main Gate',
        mapX: 20,
        mapY: 25,
        lightingScore: 96,
      },
      {
        id: 'sz-2',
        name: 'Library 24/7 Safe Desk',
        type: '24/7 Safe Haven',
        sector: 'Central Library Plaza',
        mapX: 52,
        mapY: 42,
        lightingScore: 98,
      },
      {
        id: 'sz-3',
        name: 'Girls Hostel Warden Post',
        type: 'Blue Light Tower',
        sector: 'Women Hostel Block B',
        mapX: 82,
        mapY: 31,
        lightingScore: 94,
      },
      {
        id: 'sz-4',
        name: 'Campus Infirmary & Triage',
        type: 'Medical Desk',
        sector: 'Science Lab Walkway',
        mapX: 64,
        mapY: 62,
        lightingScore: 92,
      },
    ],
    alerts: [],
    incidents: [
      {
        id: 'inc-seed-1',
        caseId: 'INC-2026-1041',
        category: 'Poor Lighting',
        severity: 'Medium',
        status: 'Resolved',
        sector: 'Science Lab Walkway',
        description:
          'Two pathway floodlights near the east engineering stairwell flickered out after 20:30, creating a dark corridor between parking and the main walkway.',
        occurredAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        anonymous: false,
        reporterName: 'Priya Sharma',
        reporterContact: 'priya.s@campus.edu',
        adminNote: 'Campus maintenance replaced both LED drivers; illuminance verified at 390 lux.',
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        updatedAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: 'inc-seed-2',
        caseId: 'INC-2026-1048',
        category: 'Suspicious Activity',
        severity: 'High',
        status: 'Patrol Dispatched',
        sector: 'Campus Transit Hub',
        description:
          'Unregistered scooter idling near the shuttle waiting bay after evening classes, following students toward the footbridge.',
        occurredAt: new Date(Date.now() - 3600000 * 4).toISOString(),
        anonymous: true,
        reporterName: 'Anonymous',
        reporterContact: '',
        adminNote: 'Unit Tejas-03 stationed at Transit Hub canopy and CAM-04 tracking activated.',
        createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ],
    trustedContacts: [
      {
        id: 'tc-1',
        name: 'Women Helpline Desk (1091 / ICC)',
        relationship: '24/7 Campus & Police Control',
        phone: '1800-11-1091',
        email: 'icc-safety@hersignal.edu.in',
        notifyBySms: true,
      },
      {
        id: 'tc-2',
        name: 'Sunita Deshmukh',
        relationship: 'Maa / Primary Guardian',
        phone: '+91 98201 44210',
        email: 'sunita.deshmukh@example.in',
        notifyBySms: true,
      },
    ],
    escorts: [
      {
        id: 'esc-1',
        ticketId: 'ESC-402',
        requesterName: 'Riya Kapoor',
        phone: '+91 98112 30491',
        fromSector: 'Central Library Plaza',
        toSector: 'Women Hostel Block B',
        scheduledTime: '21:45',
        status: 'Assigned',
        assignedUnit: 'Durga-02',
        createdAt: new Date(Date.now() - 1800000).toISOString(),
      },
    ],
    contacts: [
      {
        id: 'msg-1',
        name: 'Dr. Meenakshi Iyer',
        email: 'dean.studentwelfare@campus.edu',
        subject: 'Hostel Night Escort Coverage Expansion',
        message:
          'Requesting two additional blue-light emergency intercom posts along the south sports complex path before final exams.',
        status: 'Reviewed',
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
    ],
  };
}

let dbState: DatabaseSchema = createInitialDb();
let writeChain: Promise<void> = Promise.resolve();
const revokedTokens = new Set<string>();
const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    process.env.ADMIN_PASSCODE?.trim() ||
    FALLBACK_SESSION_SECRET
  );
}

async function ensureDbLoaded(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const seed = createInitialDb();
    dbState = {
      adminCredential: parsed.adminCredential ?? null,
      cameras: Array.isArray(parsed.cameras) && parsed.cameras.length > 0 ? parsed.cameras : seed.cameras,
      patrolUnits:
        Array.isArray(parsed.patrolUnits) && parsed.patrolUnits.length > 0
          ? parsed.patrolUnits
          : seed.patrolUnits,
      safeZones:
        Array.isArray(parsed.safeZones) && parsed.safeZones.length > 0
          ? parsed.safeZones
          : seed.safeZones,
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
      incidents: Array.isArray(parsed.incidents) ? parsed.incidents : seed.incidents,
      trustedContacts: Array.isArray(parsed.trustedContacts)
        ? parsed.trustedContacts
        : seed.trustedContacts,
      escorts: Array.isArray(parsed.escorts) ? parsed.escorts : seed.escorts,
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : seed.contacts,
    };
  } catch {
    dbState = createInitialDb();
    await persistDb();
  }
}

function persistDb(): Promise<void> {
  const snapshot = JSON.stringify(dbState, null, 2);
  writeChain = writeChain.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DB_PATH, snapshot, 'utf8');
  });
  return writeChain;
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifySecretEqual(provided: string, expected: string): boolean {
  const digestA = crypto.createHash('sha256').update(provided).digest();
  const digestB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function verifyStoredAdminPassword(password: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return verifySecretEqual(password, envPass);
  }
  if (!dbState.adminCredential) {
    return false;
  }
  const candidate = hashPassword(password, dbState.adminCredential.salt).hash;
  return verifySecretEqual(candidate, dbState.adminCredential.hash);
}

function getAdminBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function isAdminAuthenticated(req: Request): boolean {
  const token = getAdminBearerToken(req);
  if (!token || revokedTokens.has(token)) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${expStr}.${nonce}`)
    .digest('hex');
  return verifySecretEqual(sig, expectedSig);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!isAdminAuthenticated(req)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function createAdminSession(): string {
  const expStr = String(Date.now() + 4 * 60 * 60 * 1000);
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = `${expStr}.${nonce}`;
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function sanitizeAlertForPublic(alert: StoredSosAlert): PublicSosSummary {
  return {
    id: alert.id,
    code: alert.code,
    mode: alert.mode,
    status: alert.status,
    sector: alert.sector,
    lat: alert.lat,
    lng: alert.lng,
    mapX: alert.mapX,
    mapY: alert.mapY,
    assignedUnitId: alert.assignedUnitId,
    createdAt: alert.createdAt,
    updatedAt: alert.updatedAt,
  };
}

function sanitizeAlertForAdmin(alert: StoredSosAlert): SosAlert {
  const { receiptTokenHash: _hidden, ...rest } = alert;
  return rest;
}

function sanitizeIncidentForPublic(incident: IncidentReport): PublicIncidentReport {
  return {
    id: incident.id,
    caseId: incident.caseId,
    category: incident.category,
    severity: incident.severity,
    status: incident.status,
    sector: incident.sector,
    description: incident.description,
    occurredAt: incident.occurredAt,
    anonymous: incident.anonymous,
    reporterLabel: incident.anonymous ? 'Anonymous Reporter' : incident.reporterName,
    adminNote: incident.adminNote,
    createdAt: incident.createdAt,
    updatedAt: incident.updatedAt,
  };
}

function mapCoordinatesToGrid(lat: number, lng: number, sector: string): { mapX: number; mapY: number } {
  const preset = CAMPUS_SECTORS[sector];
  if (preset && Math.abs(lat - preset.lat) < 0.005 && Math.abs(lng - preset.lng) < 0.005) {
    return { mapX: preset.mapX, mapY: preset.mapY };
  }
  const normX = Math.min(88, Math.max(12, Math.round(50 + ((lng - 77.2098) / 0.004) * 35)));
  const normY = Math.min(88, Math.max(12, Math.round(50 - ((lat - 28.6138) / 0.004) * 35)));
  return { mapX: normX, mapY: normY };
}

function stepPatrolUnits(): void {
  const activeAlert = dbState.alerts.find(
    (a) => a.status === 'Active' || a.status === 'Acknowledged' || a.status === 'Dispatched',
  );
  const tick = Date.now() / 4000;
  dbState.patrolUnits = dbState.patrolUnits.map((unit, idx) => {
    if (activeAlert && unit.assignedAlertId === activeAlert.id) {
      const nextX = unit.mapX + (activeAlert.mapX - unit.mapX) * 0.25;
      const nextY = unit.mapY + (activeAlert.mapY - unit.mapY) * 0.25;
      const dist = Math.hypot(activeAlert.mapX - nextX, activeAlert.mapY - nextY);
      return {
        ...unit,
        mapX: Number(nextX.toFixed(1)),
        mapY: Number(nextY.toFixed(1)),
        etaMinutes: Math.max(1, Math.round(dist / 12)),
      };
    }
    const base = idx === 0 ? { x: 27, y: 26 } : idx === 1 ? { x: 72, y: 34 } : { x: 35, y: 68 };
    const offsetX = Math.sin(tick + idx * 2.1) * 4;
    const offsetY = Math.cos(tick + idx * 1.7) * 4;
    return {
      ...unit,
      mapX: Number((base.x + offsetX).toFixed(1)),
      mapY: Number((base.y + offsetY).toFixed(1)),
    };
  });
}

export async function createApiApp(): Promise<express.Express> {
  await ensureDbLoaded();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'HerSignal API' });
  });

  app.get('/api/maps-config', (_req, res) => {
    const rawKey = (
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();
    const apiKey =
      rawKey && !rawKey.startsWith('MY_') && !rawKey.includes('PLACEHOLDER') ? rawKey : '';
    res.setHeader('Cache-Control', 'no-store');
    res.json({ apiKey });
  });

  app.get('/api/dashboard/overview', (_req, res) => {
    stepPatrolUnits();
    const activeAlerts = dbState.alerts
      .filter((a) => a.status !== 'Resolved' && a.status !== 'Cancelled')
      .map(sanitizeAlertForPublic);

    const resolvedIncidentsCount = dbState.incidents.filter((i) => i.status === 'Resolved').length;
    res.json({
      cameras: dbState.cameras,
      patrolUnits: dbState.patrolUnits,
      safeZones: dbState.safeZones,
      activeAlerts,
      stats: {
        activeCameras: dbState.cameras.filter((c) => c.status !== 'Maintenance').length,
        availableUnits: dbState.patrolUnits.filter((u) => u.status !== 'Dispatched').length,
        avgResponseMinutes: 2.4,
        resolvedIncidentsCount,
      },
    });
  });

  app.post('/api/alerts', async (req, res) => {
    const modeRaw = req.body?.mode;
    const mode: AlertMode = modeRaw === 'silent' ? 'silent' : 'loud';
    const sector = cleanString(req.body?.sector, 80) || 'Central Library Plaza';
    const reporterName = cleanString(req.body?.reporterName, 80) || 'Campus User';
    const phone = cleanString(req.body?.phone, 32) || 'Not provided';
    const targetAlertPhone = cleanString(req.body?.targetAlertPhone, 32);
    const note = cleanString(req.body?.note, 280);

    const fallback = CAMPUS_SECTORS[sector] ?? CAMPUS_SECTORS['Central Library Plaza'];
    const rawLat = Number(req.body?.lat);
    const rawLng = Number(req.body?.lng);
    const lat = Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90 ? rawLat : fallback.lat;
    const lng = Number.isFinite(rawLng) && rawLng >= -180 && rawLng <= 180 ? rawLng : fallback.lng;
    const { mapX, mapY } = mapCoordinatesToGrid(lat, lng, sector);

    const nearestUnit =
      dbState.patrolUnits
        .slice()
        .sort(
          (a, b) =>
            Math.hypot(a.mapX - mapX, a.mapY - mapY) - Math.hypot(b.mapX - mapX, b.mapY - mapY),
        )[0] ?? null;

    const receiptToken = crypto.randomBytes(20).toString('hex');
    const code = `SOS-${Math.floor(1000 + Math.random() * 9000)}`;
    const timestamp = nowIso();
    const guardianEntries = dbState.trustedContacts.map((c) => `${c.name} (${c.phone})`);
    const notifiedGuardians = targetAlertPhone
      ? [`Direct SMS & Ring Target (${targetAlertPhone})`, ...guardianEntries]
      : guardianEntries;

    const newAlert: StoredSosAlert = {
      id: crypto.randomUUID(),
      code,
      mode,
      status: 'Active',
      reporterName,
      phone,
      sector,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      mapX,
      mapY,
      note,
      assignedUnitId: nearestUnit ? nearestUnit.id : null,
      notifiedGuardians,
      createdAt: timestamp,
      updatedAt: timestamp,
      receiptTokenHash: hashToken(receiptToken),
    };

    dbState.alerts.unshift(newAlert);
    if (nearestUnit) {
      dbState.patrolUnits = dbState.patrolUnits.map((u) =>
        u.id === nearestUnit.id
          ? { ...u, status: 'Dispatched', assignedAlertId: newAlert.id, etaMinutes: 2 }
          : u,
      );
    }
    dbState.cameras = dbState.cameras.map((cam) =>
      cam.sector === sector ? { ...cam, status: 'Alerting', lastMotionAt: timestamp } : cam,
    );

    await persistDb();

    res.status(201).json({
      alert: sanitizeAlertForPublic(newAlert),
      receiptToken,
      nearestUnit: nearestUnit?.callSign ?? 'Shakti-01',
      notifiedGuardians,
    });
  });

  app.patch('/api/alerts/:id/cancel', async (req, res) => {
    const id = cleanString(req.params.id, 64);
    const receiptToken = cleanString(req.body?.receiptToken, 128);
    const alert = dbState.alerts.find((a) => a.id === id);
    if (!alert) {
      res.status(404).json({ error: 'SOS alert not found.' });
      return;
    }

    const isOwner =
      receiptToken.length > 0 && verifySecretEqual(hashToken(receiptToken), alert.receiptTokenHash);
    if (!isOwner && !isAdminAuthenticated(req)) {
      res.status(403).json({ error: 'Authorization required to cancel this SOS alert.' });
      return;
    }

    alert.status = 'Cancelled';
    alert.updatedAt = nowIso();
    dbState.patrolUnits = dbState.patrolUnits.map((u) =>
      u.assignedAlertId === alert.id
        ? { ...u, status: 'Patrolling', assignedAlertId: null }
        : u,
    );
    dbState.cameras = dbState.cameras.map((cam) =>
      cam.sector === alert.sector && cam.status === 'Alerting'
        ? { ...cam, status: 'Streaming' }
        : cam,
    );
    await persistDb();

    res.json({ alert: sanitizeAlertForPublic(alert) });
  });

  app.get('/api/incidents', (req, res) => {
    const caseIdQuery = cleanString(req.query.caseId, 40).toUpperCase();
    const list = caseIdQuery
      ? dbState.incidents.filter((i) => i.caseId.toUpperCase() === caseIdQuery)
      : dbState.incidents;
    res.json({ incidents: list.map(sanitizeIncidentForPublic) });
  });

  app.post('/api/incidents', async (req, res) => {
    const category = cleanString(req.body?.category, 60) as IncidentCategory;
    const severity = cleanString(req.body?.severity, 20) as IncidentSeverity;
    const sector = cleanString(req.body?.sector, 80);
    const description = cleanString(req.body?.description, 1500);
    const occurredAt = cleanString(req.body?.occurredAt, 40) || nowIso();
    const anonymous = Boolean(req.body?.anonymous);
    const reporterName = anonymous
      ? 'Anonymous'
      : cleanString(req.body?.reporterName, 80) || 'Unnamed Student';
    const reporterContact = anonymous ? '' : cleanString(req.body?.reporterContact, 120);

    if (!ALLOWED_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Please select a valid incident category.' });
      return;
    }
    if (!ALLOWED_SEVERITIES.includes(severity)) {
      res.status(400).json({ error: 'Please select a valid severity level.' });
      return;
    }
    if (!sector) {
      res.status(400).json({ error: 'Location or sector is required.' });
      return;
    }
    if (description.length < 12) {
      res.status(400).json({ error: 'Please provide at least 12 characters describing the incident.' });
      return;
    }

    const timestamp = nowIso();
    const caseId = `INC-2026-${Math.floor(1100 + Math.random() * 8800)}`;
    const record: IncidentReport = {
      id: crypto.randomUUID(),
      caseId,
      category,
      severity,
      status: 'Pending',
      sector,
      description,
      occurredAt,
      anonymous,
      reporterName,
      reporterContact,
      adminNote: 'Logged with Campus Safety Dispatch. Awaiting officer triage.',
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    dbState.incidents.unshift(record);
    await persistDb();
    res.status(201).json({ incident: sanitizeIncidentForPublic(record) });
  });

  app.get('/api/trusted-contacts', (_req, res) => {
    res.json({ contacts: dbState.trustedContacts });
  });

  app.post('/api/trusted-contacts', async (req, res) => {
    const name = cleanString(req.body?.name, 80);
    const relationship = cleanString(req.body?.relationship, 60) || 'Trusted Guardian';
    const phone = cleanString(req.body?.phone, 32);
    const email = cleanString(req.body?.email, 120);

    if (!name || !phone) {
      res.status(400).json({ error: 'Guardian name and phone number are required.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const contact: TrustedContact = {
      id: crypto.randomUUID(),
      name,
      relationship,
      phone,
      email,
      notifyBySms: true,
    };
    dbState.trustedContacts.push(contact);
    await persistDb();
    res.status(201).json({ contact });
  });

  app.delete('/api/trusted-contacts/:id', async (req, res) => {
    const id = cleanString(req.params.id, 64);
    const before = dbState.trustedContacts.length;
    dbState.trustedContacts = dbState.trustedContacts.filter((c) => c.id !== id);
    if (dbState.trustedContacts.length === before) {
      res.status(404).json({ error: 'Contact not found.' });
      return;
    }
    await persistDb();
    res.json({ ok: true });
  });

  app.get('/api/escorts', (_req, res) => {
    const safeEscorts = dbState.escorts.map(({ phone: _p, ...rest }) => rest);
    res.json({ escorts: safeEscorts });
  });

  app.post('/api/escorts', async (req, res) => {
    const requesterName = cleanString(req.body?.requesterName, 80);
    const phone = cleanString(req.body?.phone, 32);
    const fromSector = cleanString(req.body?.fromSector, 80);
    const toSector = cleanString(req.body?.toSector, 80);
    const scheduledTime = cleanString(req.body?.scheduledTime, 20) || 'Immediate';

    if (!requesterName || !phone || !fromSector || !toSector) {
      res.status(400).json({ error: 'Name, phone, pickup sector, and destination are required.' });
      return;
    }
    if (fromSector === toSector) {
      res.status(400).json({ error: 'Pickup and destination sectors must be different.' });
      return;
    }

    const escort: EscortRequest = {
      id: crypto.randomUUID(),
      ticketId: `ESC-${Math.floor(500 + Math.random() * 490)}`,
      requesterName,
      phone,
      fromSector,
      toSector,
      scheduledTime,
      status: 'Requested',
      assignedUnit: null,
      createdAt: nowIso(),
    };

    dbState.escorts.unshift(escort);
    await persistDb();
    res.status(201).json({
      escort: {
        id: escort.id,
        ticketId: escort.ticketId,
        requesterName: escort.requesterName,
        fromSector: escort.fromSector,
        toSector: escort.toSector,
        scheduledTime: escort.scheduledTime,
        status: escort.status,
        assignedUnit: escort.assignedUnit,
        createdAt: escort.createdAt,
      },
    });
  });

  app.post('/api/contact-messages', async (req, res) => {
    const name = cleanString(req.body?.name, 80);
    const email = cleanString(req.body?.email, 120);
    const subject = cleanString(req.body?.subject, 120);
    const message = cleanString(req.body?.message, 1500);

    if (!name || !isValidEmail(email) || !subject || message.length < 8) {
      res.status(400).json({
        error: 'Please enter your name, a valid email, subject, and a brief message.',
      });
      return;
    }

    const record: ContactMessage = {
      id: crypto.randomUUID(),
      name,
      email,
      subject,
      message,
      status: 'New',
      createdAt: nowIso(),
    };
    dbState.contacts.unshift(record);
    await persistDb();
    res.status(201).json({ ok: true, id: record.id });
  });

  // --- Admin Auth & Dispatch Control Routes ---

  app.get('/api/admin/status', (req, res) => {
    const envManaged = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const configured = envManaged || Boolean(dbState.adminCredential);
    res.json({
      configured,
      envManaged,
      authenticated: isAdminAuthenticated(req),
    });
  });

  app.post('/api/admin/claim', async (req, res) => {
    if (process.env.ADMIN_PASSCODE?.trim() || dbState.adminCredential) {
      res.status(409).json({ error: 'Admin password is already configured. Please sign in.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
      return;
    }

    dbState.adminCredential = hashPassword(password);
    await persistDb();
    const token = createAdminSession();
    res.status(201).json({ token, configured: true });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }
    if (!process.env.ADMIN_PASSCODE?.trim() && !dbState.adminCredential) {
      res.status(400).json({ error: 'Admin access has not been initialized yet.' });
      return;
    }
    if (!verifyStoredAdminPassword(password)) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }
    const token = createAdminSession();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = getAdminBearerToken(req);
    if (token) revokedTokens.add(token);
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    stepPatrolUnits();
    const payload: AdminOverviewResponse = {
      alerts: dbState.alerts.map(sanitizeAlertForAdmin),
      incidents: dbState.incidents,
      cameras: dbState.cameras,
      patrolUnits: dbState.patrolUnits,
      escorts: dbState.escorts,
      contacts: dbState.contacts,
    };
    res.json(payload);
  });

  app.patch('/api/admin/alerts/:id', requireAdmin, async (req, res) => {
    const id = cleanString(req.params.id, 64);
    const status = cleanString(req.body?.status, 30) as AlertStatus;
    const assignedUnitId =
      req.body?.assignedUnitId === null ? null : cleanString(req.body?.assignedUnitId, 64);

    const alert = dbState.alerts.find((a) => a.id === id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    if (status && !ALLOWED_ALERT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid alert status.' });
      return;
    }

    if (status) alert.status = status;
    if (req.body?.assignedUnitId !== undefined) {
      alert.assignedUnitId = assignedUnitId || null;
    }
    alert.updatedAt = nowIso();

    if (alert.status === 'Resolved' || alert.status === 'Cancelled') {
      dbState.patrolUnits = dbState.patrolUnits.map((u) =>
        u.assignedAlertId === alert.id
          ? { ...u, status: 'Available', assignedAlertId: null }
          : u,
      );
      dbState.cameras = dbState.cameras.map((c) =>
        c.sector === alert.sector && c.status === 'Alerting' ? { ...c, status: 'Streaming' } : c,
      );
    } else if (alert.assignedUnitId) {
      dbState.patrolUnits = dbState.patrolUnits.map((u) =>
        u.id === alert.assignedUnitId
          ? { ...u, status: 'Dispatched', assignedAlertId: alert.id, etaMinutes: 2 }
          : u,
      );
    }

    await persistDb();
    res.json({ alert: sanitizeAlertForAdmin(alert) });
  });

  app.patch('/api/admin/incidents/:id', requireAdmin, async (req, res) => {
    const id = cleanString(req.params.id, 64);
    const status = cleanString(req.body?.status, 30) as IncidentStatus;
    const adminNote = cleanString(req.body?.adminNote, 400);

    const incident = dbState.incidents.find((i) => i.id === id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }
    if (status && !ALLOWED_INCIDENT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid incident status.' });
      return;
    }
    if (status) incident.status = status;
    if (adminNote) incident.adminNote = adminNote;
    incident.updatedAt = nowIso();

    await persistDb();
    res.json({ incident });
  });

  app.patch('/api/admin/cameras/:id', requireAdmin, async (req, res) => {
    const id = cleanString(req.params.id, 64);
    const cam = dbState.cameras.find((c) => c.id === id);
    if (!cam) {
      res.status(404).json({ error: 'Camera node not found.' });
      return;
    }
    if (typeof req.body?.aiTracking === 'boolean') cam.aiTracking = req.body.aiTracking;
    if (typeof req.body?.nightVision === 'boolean') cam.nightVision = req.body.nightVision;
    if (typeof req.body?.sirenActive === 'boolean') cam.sirenActive = req.body.sirenActive;
    if (
      req.body?.status === 'Streaming' ||
      req.body?.status === 'Alerting' ||
      req.body?.status === 'Maintenance'
    ) {
      cam.status = req.body.status;
    }

    await persistDb();
    res.json({ camera: cam });
  });

  app.patch('/api/admin/escorts/:id', requireAdmin, async (req, res) => {
    const id = cleanString(req.params.id, 64);
    const status = cleanString(req.body?.status, 24) as EscortStatus;
    const assignedUnit = cleanString(req.body?.assignedUnit, 60);
    const escort = dbState.escorts.find((e) => e.id === id);
    if (!escort) {
      res.status(404).json({ error: 'Escort request not found.' });
      return;
    }
    if (status && !ALLOWED_ESCORT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid escort status.' });
      return;
    }
    if (status) escort.status = status;
    if (assignedUnit) escort.assignedUnit = assignedUnit;
    await persistDb();
    res.json({ escort });
  });

  app.patch('/api/admin/contacts/:id', requireAdmin, async (req, res) => {
    const id = cleanString(req.params.id, 64);
    const status = cleanString(req.body?.status, 24) as ContactStatus;
    const msg = dbState.contacts.find((c) => c.id === id);
    if (!msg) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    if (!ALLOWED_CONTACT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid message status.' });
      return;
    }
    msg.status = status;
    await persistDb();
    res.json({ contact: msg });
  });

  return app;
}

async function startServer(): Promise<void> {
  const app = await createApiApp();

  // Mount Vite in dev or serve built dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HerSignal server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start HerSignal server:', err);
    process.exit(1);
  });
}
